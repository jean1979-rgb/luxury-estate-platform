import "server-only";

import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const INTELLIGENCE_COOKIE_NAME = "pem_intelligence";

export const INTELLIGENCE_COOKIE_MAX_AGE =
  60 * 60 * 24 * 30;

const TOKEN_BYTES = 32;

function getSecret(): string {
  const secret = process.env.INTELLIGENCE_IDENTITY_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "INTELLIGENCE_IDENTITY_SECRET no configurado correctamente"
    );
  }

  return secret;
}

function signToken(token: string): string {
  return createHmac("sha256", getSecret())
    .update("pem-intelligence-v1:")
    .update(token)
    .digest("hex");
}

export function createIntelligenceIdentity(): {
  cookieValue: string;
  tokenHash: string;
} {
  const token = randomBytes(TOKEN_BYTES).toString("hex");
  const signature = signToken(token);

  return {
    cookieValue: `${token}.${signature}`,
    tokenHash: signature,
  };
}

export function verifyIntelligenceIdentity(
  cookieValue: string | undefined
): string | null {
  if (!cookieValue || cookieValue.length !== 129) {
    return null;
  }

  const parts = cookieValue.split(".");

  if (parts.length !== 2) return null;

  const [token, signature] = parts;

  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  if (!/^[a-f0-9]{64}$/.test(signature)) return null;

  const expected = signToken(token);

  if (
    !timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expected, "hex")
    )
  ) {
    return null;
  }

  return signature;
}

export function intelligenceCookieOptions() {
  return {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: INTELLIGENCE_COOKIE_MAX_AGE,
  };
}
