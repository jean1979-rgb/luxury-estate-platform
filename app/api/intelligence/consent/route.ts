import { NextRequest, NextResponse } from "next/server";

import {
  INTELLIGENCE_COOKIE_NAME,
  intelligenceCookieOptions,
} from "@/lib/intelligence/identity";

import {
  INTELLIGENCE_CONSENT_VERSION,
  IntelligenceConsentError,
  validateIntelligenceConsent,
} from "@/lib/intelligence/consent-contract";

import {
  acceptIntelligenceConsent,
  revokeIntelligenceConsent,
  hasValidIntelligenceConsent,
} from "@/lib/intelligence/consent-service";

import {
  IntelligenceRequestError,
  requireIntelligenceOrigin,
  readIntelligenceJson,
  intelligenceResponseHeaders,
} from "@/lib/intelligence/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isEnabled(): boolean {
  return process.env.INTELLIGENCE_ENABLED === "true";
}

function json(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: intelligenceResponseHeaders(),
  });
}

function clearIdentity(response: NextResponse) {
  response.cookies.set(
    INTELLIGENCE_COOKIE_NAME,
    "",
    {
      ...intelligenceCookieOptions(),
      maxAge: 0,
      expires: new Date(0),
    }
  );

  return response;
}

function handleError(error: unknown) {
  if (error instanceof IntelligenceRequestError) {
    return json(
      { ok: false, error: error.message },
      error.status
    );
  }

  if (error instanceof IntelligenceConsentError) {
    return json(
      { ok: false, error: error.message },
      400
    );
  }

  console.error("[Intelligence] Consent request failed");

  return json(
    { ok: false, error: "SERVICE_UNAVAILABLE" },
    503
  );
}

export async function GET(request: NextRequest) {
  try {
    const enabled = isEnabled();

    const cookie = request.cookies.get(
      INTELLIGENCE_COOKIE_NAME
    )?.value;

    const accepted = enabled
      ? await hasValidIntelligenceConsent(cookie)
      : false;

    return json({
      ok: true,
      enabled,
      accepted,
      version: INTELLIGENCE_CONSENT_VERSION,
    });

  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    requireIntelligenceOrigin(request);

    const body = await readIntelligenceJson(
      request,
      2048
    );

    const input = validateIntelligenceConsent(body);

    const cookie = request.cookies.get(
      INTELLIGENCE_COOKIE_NAME
    )?.value;

    if (input.action === "ACCEPT") {
      if (!isEnabled()) {
        return json(
          { ok: false, error: "INTELLIGENCE_DISABLED" },
          503
        );
      }

      const identity =
        await acceptIntelligenceConsent(cookie);

      const remainingSeconds = Math.max(
        0,
        Math.floor(
          (identity.expiresAt.getTime() - Date.now()) / 1000
        )
      );

      const response = json({
        ok: true,
        accepted: true,
        version: INTELLIGENCE_CONSENT_VERSION,
      });

      response.cookies.set(
        INTELLIGENCE_COOKIE_NAME,
        identity.cookieValue,
        {
          ...intelligenceCookieOptions(),
          maxAge: remainingSeconds,
          expires: identity.expiresAt,
        }
      );

      return response;
    }

    await revokeIntelligenceConsent(cookie);

    return clearIdentity(json({
      ok: true,
      accepted: false,
      version: INTELLIGENCE_CONSENT_VERSION,
    }));

  } catch (error) {
    return handleError(error);
  }
}
