import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { confirmConciergeIdentityLink } from "@/lib/intelligence/identity-link-service";
import { LINK_CONSENT_VERSION } from "@/lib/intelligence/identity-challenge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;

function response(
  body: Record<string, unknown>,
  status: number
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}


async function readLimitedBody(
  request: Request
): Promise<unknown> {
  const declaredLength =
    request.headers.get("content-length");

  if (
    declaredLength &&
    Number(declaredLength) > MAX_BODY_BYTES
  ) {
    throw new Error("BODY_TOO_LARGE");
  }

  if (!request.body) {
    throw new Error("INVALID_INPUT");
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();

  let size = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }

      text += decoder.decode(value, {
        stream: true,
      });
    }

    text += decoder.decode();

    return JSON.parse(text);

  } finally {
    reader.releaseLock();
  }
}


export async function POST(request: Request) {
  if (
    process.env.INTELLIGENCE_ENABLED !== "true" ||
    process.env.CONCIERGE_PUBLIC_INTAKE_ENABLED !== "true"
  ) {
    return response({ ok: false }, 503);
  }

  const contentType =
    request.headers.get("content-type") || "";

  if (
    contentType.split(";")[0].trim().toLowerCase()
      !== "application/json"
  ) {
    return response(
      {
        ok: false,
        message: "Formato de solicitud no permitido.",
      },
      415
    );
  }

  const origin = request.headers.get("origin");

  const allowedOrigins = new Set([
    "https://privateestatesmexico.com",
    "https://www.privateestatesmexico.com",
  ]);

  if (process.env.NODE_ENV === "development") {
    allowedOrigins.add("http://localhost:3000");
    allowedOrigins.add("http://127.0.0.1:3000");
  }

  if (!origin || !allowedOrigins.has(origin)) {
    return response(
      {
        ok: false,
        message: "Origen no permitido.",
      },
      403
    );
  }


  const fetchSite = request.headers.get("sec-fetch-site");

  if (fetchSite && fetchSite !== "same-origin") {
    return response({ ok: false }, 403);
  }

  try {
    const body = await readLimitedBody(request);

    if (
      !isRecord(body) ||
      Object.keys(body).length !== 3 ||
      typeof body.token !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.token) ||
      body.consentAccepted !== true ||
      body.consentVersion !== LINK_CONSENT_VERSION
    ) {
      return response({ ok: false }, 400);
    }

    const visitorCookie = (await cookies())
      .get("pem_intelligence")?.value;

    if (!visitorCookie) {
      return response({ ok: false }, 400);
    }

    await confirmConciergeIdentityLink(
      body.token,
      visitorCookie,
      LINK_CONSENT_VERSION
    );

    return response({ ok: true }, 200);
  } catch {
    return response({ ok: false }, 400);
  }
}
