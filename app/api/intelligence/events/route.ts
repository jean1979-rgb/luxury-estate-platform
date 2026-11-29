import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  INTELLIGENCE_COOKIE_NAME,
} from "@/lib/intelligence/identity";

import {
  IntelligenceRequestError,
  requireIntelligenceOrigin,
  readIntelligenceJson,
  intelligenceResponseHeaders,
} from "@/lib/intelligence/request-security";

import {
  IntelligenceEventError,
} from "@/lib/intelligence/event-validation";

import {
  IntelligenceAssetError,
} from "@/lib/intelligence/asset-validation";

import {
  IntelligenceRateLimitError,
} from "@/lib/intelligence/event-rate-limit";

import {
  recordIntelligenceEvent,
} from "@/lib/intelligence/event-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(
  body: Record<string, unknown>,
  status: number,
  retryAfter?: number
) {
  const headers = new Headers(
    intelligenceResponseHeaders()
  );

  if (retryAfter !== undefined) {
    headers.set(
      "Retry-After",
      String(retryAfter)
    );
  }

  return NextResponse.json(body, {
    status,
    headers,
  });
}

export async function POST(
  request: NextRequest
) {
  try {
    requireIntelligenceOrigin(request);

    if (
      process.env.INTELLIGENCE_ENABLED !== "true"
    ) {
      return respond(
        { ok: false, error: "DISABLED" },
        503
      );
    }

    const cookieValue = request.cookies.get(
      INTELLIGENCE_COOKIE_NAME
    )?.value;

    if (!cookieValue) {
      return respond(
        { ok: false, error: "NO_CONSENT" },
        403
      );
    }

    const input = await readIntelligenceJson(
      request,
      8192
    );

    const result = await recordIntelligenceEvent(
      cookieValue,
      input,
      "CLIENT"
    );

    switch (result.status) {
      case "RECORDED":
      case "DUPLICATE":
        return respond({ ok: true }, 200);

      case "NO_CONSENT":
        return respond(
          { ok: false, error: "NO_CONSENT" },
          403
        );

      case "DISABLED":
        return respond(
          { ok: false, error: "DISABLED" },
          503
        );
    }
  } catch (error) {
    if (error instanceof IntelligenceRequestError) {
      return respond(
        { ok: false, error: error.message },
        error.status
      );
    }

    if (error instanceof IntelligenceEventError) {
      return respond(
        { ok: false, error: "INVALID_EVENT" },
        400
      );
    }

    if (error instanceof IntelligenceAssetError) {
      return respond(
        { ok: false, error: "INVALID_ASSET" },
        400
      );
    }

    if (error instanceof IntelligenceRateLimitError) {
      return respond(
        { ok: false, error: "RATE_LIMIT_EXCEEDED" },
        429,
        error.retryAfter
      );
    }

    console.error(
      "[Intelligence] Event processing failed"
    );

    return respond(
      { ok: false, error: "SERVICE_UNAVAILABLE" },
      503
    );
  }
}
