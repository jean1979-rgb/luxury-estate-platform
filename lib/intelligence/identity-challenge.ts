import "server-only";

import {
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";

export const LINK_CONSENT_VERSION = "pem-concierge-link-v1";
export const CHALLENGE_TTL_MS = 15 * 60 * 1000;

function secret(): string {
  const value = process.env.INTELLIGENCE_IDENTITY_SECRET;

  if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error("IDENTITY_SECRET_UNAVAILABLE");
  }

  return value;
}

function digest(scope: string, value: string): string {
  return createHmac("sha256", secret())
    .update("pem-concierge-v1:" + scope + ":" + value)
    .digest("hex");
}

export function hashChallengeToken(token: string): string {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new Error("INVALID_CHALLENGE_TOKEN");
  }

  return digest("token", token);
}

export function hashChallengeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();

  if (
    normalized.length > 254 ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(normalized)
  ) {
    throw new Error("INVALID_CHALLENGE_EMAIL");
  }

  return digest("email", normalized);
}

export function createIdentityChallenge(
  email: string,
  now = new Date()
) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("INVALID_CHALLENGE_DATE");
  }

  const token = randomBytes(32).toString("hex");

  return {
    token,
    tokenHash: hashChallengeToken(token),
    emailHash: hashChallengeEmail(email),
    consentVersion: LINK_CONSENT_VERSION,
    createdAt: now,
    expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
  };
}

export function matchesChallengeHash(
  actual: string,
  expected: string
): boolean {
  if (
    !/^[a-f0-9]{64}$/.test(actual) ||
    !/^[a-f0-9]{64}$/.test(expected)
  ) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(actual, "hex"),
    Buffer.from(expected, "hex")
  );
}

export function isUsableIdentityChallenge(
  challenge: {
    createdAt: Date;
    expiresAt: Date;
    consumedAt: Date | null;
    consentVersion: string;
  },
  now = new Date()
): boolean {
  const current = now.getTime();
  const created = challenge.createdAt.getTime();
  const expires = challenge.expiresAt.getTime();

  return (
    Number.isFinite(current) &&
    Number.isFinite(created) &&
    Number.isFinite(expires) &&
    challenge.consumedAt === null &&
    challenge.consentVersion === LINK_CONSENT_VERSION &&
    expires - created === CHALLENGE_TTL_MS &&
    current >= created &&
    current < expires
  );
}
