import "server-only";

import { prisma } from "@/lib/prisma";
import { getIntelligenceRetentionCutoffs } from "./retention-policy";

export async function previewIntelligenceRetention(
  now = new Date()
) {
  const { inactiveBefore, revokedBefore } =
    getIntelligenceRetentionCutoffs(now);

  const where = {
    OR: [
      { lastSeenAt: { lt: inactiveBefore } },
      { revokedAt: { lt: revokedBefore } },
    ],
  };

  return prisma.$transaction(async tx => {
    const visitors = await tx.intelligenceVisitor.count({
      where,
    });

    const sessions = await tx.intelligenceSession.count({
      where: { visitor: where },
    });

    const events = await tx.intelligenceEvent.count({
      where: {
        OR: [
          { occurredAt: { lt: inactiveBefore } },
          { session: { visitor: where } },
        ],
      },
    });

    const links = await tx.intelligenceContactLink.count({
      where: { visitor: where },
    });

    return {
      visitors,
      sessions,
      events,
      links,
      dryRun: true,
    };
  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });
}

export async function purgeExpiredIntelligenceData(
  now = new Date()
) {
  if (process.env.INTELLIGENCE_RETENTION_ENABLED !== "true") {
    throw new Error("Intelligence retention is disabled");
  }

  const { inactiveBefore, revokedBefore } =
    getIntelligenceRetentionCutoffs(now);

  return prisma.$transaction(async tx => {
    const events = await tx.intelligenceEvent.deleteMany({
      where: {
        occurredAt: { lt: inactiveBefore },
      },
    });

    const visitors = await tx.intelligenceVisitor.deleteMany({
      where: {
        OR: [
          { lastSeenAt: { lt: inactiveBefore } },
          { revokedAt: { lt: revokedBefore } },
        ],
      },
    });

    return {
      deletedExpiredEvents: events.count,
      deletedVisitors: visitors.count,
    };
  }, {
    isolationLevel: "Serializable",
    maxWait: 5000,
    timeout: 30000,
  });
}
