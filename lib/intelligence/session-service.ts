import "server-only";

import type { Prisma } from "@prisma/client";

import { verifyIntelligenceIdentity } from "./identity";
import { hasActiveIntelligenceConsent } from "./consent-contract";

export const INTELLIGENCE_SESSION_IDLE_MS =
  30 * 60 * 1000;

export type IntelligenceSessionContext = {
  visitorId: string;
  sessionId: string;
  startedAt: Date;
  lastActivityAt: Date;
  newSession: boolean;
};

export async function lockIntelligenceVisitor(
  tx: Prisma.TransactionClient,
  cookieValue: string | undefined
): Promise<string | null> {
  const tokenHash =
    verifyIntelligenceIdentity(cookieValue);

  if (!tokenHash) return null;

  const rows = await tx.$queryRaw<Array<{
    id: string;
    consentVersion: string;
    consentedAt: Date;
    revokedAt: Date | null;
  }>>`
    SELECT
      "id",
      "consentVersion",
      "consentedAt",
      "revokedAt"
    FROM "IntelligenceVisitor"
    WHERE "tokenHash" = ${tokenHash}
    FOR UPDATE
  `;

  const visitor = rows[0] ?? null;

  if (!visitor || !hasActiveIntelligenceConsent(visitor)) {
    return null;
  }

  return visitor.id;
}

export async function resolveIntelligenceSession(
  tx: Prisma.TransactionClient,
  cookieValue: string | undefined
): Promise<IntelligenceSessionContext | null> {
  const visitorId = await lockIntelligenceVisitor(
    tx,
    cookieValue
  );

  if (!visitorId) return null;

  const now = new Date();

  const inactivityLimit = new Date(
    now.getTime() - INTELLIGENCE_SESSION_IDLE_MS
  );

  await tx.$executeRaw`
    UPDATE "IntelligenceSession"
    SET "endedAt" = "lastActivityAt"
    WHERE "visitorId" = ${visitorId}
      AND "endedAt" IS NULL
      AND "lastActivityAt" <= ${inactivityLimit}
  `;

  const activeSession =
    await tx.intelligenceSession.findFirst({
      where: {
        visitorId,
        endedAt: null,
        lastActivityAt: {
          gt: inactivityLimit,
        },
      },
      orderBy: [
        { lastActivityAt: "desc" },
        { id: "desc" },
      ],
      select: {
        id: true,
        startedAt: true,
        lastActivityAt: true,
      },
    });

  const activityAt = new Date(Math.max(
    now.getTime(),
    activeSession?.lastActivityAt.getTime() ?? 0
  ));

  const session = activeSession
    ? await tx.intelligenceSession.update({
        where: { id: activeSession.id },
        data: {
          lastActivityAt: activityAt,
        },
        select: {
          id: true,
          startedAt: true,
          lastActivityAt: true,
        },
      })
    : await tx.intelligenceSession.create({
        data: {
          visitorId,
          startedAt: now,
          lastActivityAt: now,
        },
        select: {
          id: true,
          startedAt: true,
          lastActivityAt: true,
        },
      });

  await tx.$executeRaw`
    UPDATE "IntelligenceVisitor"
    SET "lastSeenAt" = GREATEST(
      "lastSeenAt", ${activityAt}
    )
    WHERE "id" = ${visitorId}
  `;

  return {
    visitorId,
    sessionId: session.id,
    startedAt: session.startedAt,
    lastActivityAt: session.lastActivityAt,
    newSession: activeSession === null,
  };
}
