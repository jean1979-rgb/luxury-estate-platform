export const INTELLIGENCE_CONSENT_VERSION = "pem-analytics-v1";

export const INTELLIGENCE_CONSENT_MAX_AGE_MS =
  30 * 24 * 60 * 60 * 1000;

export type IntelligenceConsentAction =
  | "ACCEPT"
  | "REJECT"
  | "REVOKE";

export type IntelligenceConsentInput = {
  action: IntelligenceConsentAction;
  version: typeof INTELLIGENCE_CONSENT_VERSION;
};

export type IntelligenceConsentRecord = {
  consentVersion: string;
  consentedAt: Date;
  revokedAt: Date | null;
};

export class IntelligenceConsentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IntelligenceConsentError";
  }
}

export function validateIntelligenceConsent(
  input: unknown
): IntelligenceConsentInput {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    throw new IntelligenceConsentError("INVALID_BODY");
  }

  const data = input as Record<string, unknown>;
  const keys = Object.keys(data);

  if (
    keys.length !== 2 ||
    keys.some(key => key !== "action" && key !== "version")
  ) {
    throw new IntelligenceConsentError("INVALID_FIELDS");
  }

  const action = data.action;

  if (
    action !== "ACCEPT" &&
    action !== "REJECT" &&
    action !== "REVOKE"
  ) {
    throw new IntelligenceConsentError("INVALID_ACTION");
  }

  if (data.version !== INTELLIGENCE_CONSENT_VERSION) {
    throw new IntelligenceConsentError("INVALID_VERSION");
  }

  return {
    action,
    version: INTELLIGENCE_CONSENT_VERSION,
  };
}

export function hasActiveIntelligenceConsent(
  record: IntelligenceConsentRecord | null,
  now: Date = new Date()
): boolean {
  if (!record) return false;

  if (
    record.consentVersion !== INTELLIGENCE_CONSENT_VERSION ||
    record.revokedAt !== null
  ) {
    return false;
  }

  const consentedAt = record.consentedAt.getTime();
  const currentTime = now.getTime();

  if (
    !Number.isFinite(consentedAt) ||
    !Number.isFinite(currentTime)
  ) {
    return false;
  }

  const age = currentTime - consentedAt;

  return (
    age >= 0 &&
    age < INTELLIGENCE_CONSENT_MAX_AGE_MS
  );
}
