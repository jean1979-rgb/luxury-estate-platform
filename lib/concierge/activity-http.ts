import "server-only";

import { NextResponse } from "next/server";

import {
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  ConciergeActivityError,
} from "@/lib/concierge/activities";

export function activityReply(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export function requireActivityOrigin(
  request: Request
) {
  const allowed = new Set([
    "https://privateestatesmexico.com",
    "https://www.privateestatesmexico.com",
  ]);

  if (process.env.NODE_ENV === "development") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
  }

  const origin = request.headers.get("origin");

  if (!origin || !allowed.has(origin)) {
    throw new ConciergeActivityError(
      "Origen no permitido.",
      403
    );
  }
}

export function activityError(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2034"
  ) {
    return activityReply(
      {
        ok: false,
        message: "Otro cambio comercial esta en curso. Recarga e intenta nuevamente.",
      },
      409
    );
  }


  if (
    error instanceof ConciergeAccessError ||
    error instanceof ConciergeActivityError
  ) {
    return activityReply(
      {
        ok: false,
        message: error.message,
      },
      error.status
    );
  }

  console.error("Concierge activity operation failed");

  return activityReply(
    {
      ok: false,
      message: "No se pudo procesar la actividad.",
    },
    500
  );
}

export async function readActivityInput(
  request: Request
): Promise<Record<string, unknown>> {
  const contentType =
    request.headers.get("content-type") || "";

  if (
    contentType.split(";")[0].trim().toLowerCase()
      !== "application/json"
  ) {
    throw new ConciergeActivityError(
      "Formato no permitido.",
      415
    );
  }

  if (!request.body) {
    throw new ConciergeActivityError(
      "Solicitud invalida."
    );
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

      if (size > 32768) {
        await reader.cancel();

        throw new ConciergeActivityError(
          "Solicitud demasiado extensa.",
          413
        );
      }

      text += decoder.decode(value, {
        stream: true,
      });
    }

    text += decoder.decode();

  } finally {
    reader.releaseLock();
  }

  let body: unknown;

  try {
    body = JSON.parse(text);
  } catch {
    throw new ConciergeActivityError(
      "Solicitud invalida."
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new ConciergeActivityError(
      "Solicitud invalida."
    );
  }

  return body as Record<string, unknown>;
}
