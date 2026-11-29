export const INTELLIGENCE_RETENTION_DAYS = 90;
export const INTELLIGENCE_REVOKED_RETENTION_DAYS = 7;

export function getIntelligenceRetentionCutoffs(now = new Date()) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid retention date");
  }

  return {
    inactiveBefore: new Date(
      now.getTime() - INTELLIGENCE_RETENTION_DAYS * 86400000
    ),
    revokedBefore: new Date(
      now.getTime() - INTELLIGENCE_REVOKED_RETENTION_DAYS * 86400000
    ),
  };
}
