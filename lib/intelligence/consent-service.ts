import "server-only";

import { prisma } from "@/lib/prisma";

import {
  createIntelligenceIdentity,
  verifyIntelligenceIdentity,
} from "./identity";

import {
  INTELLIGENCE_CONSENT_VERSION,
  INTELLIGENCE_CONSENT_MAX_AGE_MS,
  hasActiveIntelligenceConsent,
} from "./consent-contract";

export type IntelligenceAcceptedIdentity = {
  cookieValue: string;
  expiresAt: Date;
};

export async function hasValidIntelligenceConsent(
  cookieValue: string | undefined
): Promise<boolean> {
  const tokenHash =
    verifyIntelligenceIdentity(cookieValue);

  if (!tokenHash) return false;

  const visitor = await prisma.intelligenceVisitor.findUnique({
    where: { tokenHash },
    select: {
      consentVersion: true,
      consentedAt: true,
      revokedAt: true,
    },
  });

  return hasActiveIntelligenceConsent(visitor);
}

export async function acceptIntelligenceConsent(
  previousCookie?: string
): Promise<IntelligenceAcceptedIdentity> {
  const previousHash =
    verifyIntelligenceIdentity(previousCookie);

  return prisma.$transaction(async (tx) => {
    if (previousHash && previousCookie) {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "IntelligenceVisitor"
        WHERE "tokenHash" = ${previousHash}
        FOR UPDATE
      `;

      if (rows[0]) {
        const visitor =
          await tx.intelligenceVisitor.findUnique({
            where: { id: rows[0].id },
          });

        if (visitor && hasActiveIntelligenceConsent(visitor)) {
          return {
            cookieValue: previousCookie,
            expiresAt: new Date(
              visitor.consentedAt.getTime() +
              INTELLIGENCE_CONSENT_MAX_AGE_MS
            ),
          };
        }
      }
    }

    const identity = createIntelligenceIdentity();
    const now = new Date();

    await tx.intelligenceVisitor.create({
      data: {
        tokenHash: identity.tokenHash,
        consentVersion: INTELLIGENCE_CONSENT_VERSION,
        consentedAt: now,
        lastSeenAt: now,
      },
    });

    return {
      cookieValue: identity.cookieValue,
      expiresAt: new Date(
        now.getTime() + INTELLIGENCE_CONSENT_MAX_AGE_MS
      ),
    };
  }, {
    maxWait: 5000,
    timeout: 15000,
  });
}

export async function revokeIntelligenceConsent(
  cookieValue: string | undefined
): Promise<void> {
  const tokenHash =
    verifyIntelligenceIdentity(cookieValue);

  if (!tokenHash) return;

  await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "IntelligenceVisitor"
      WHERE "tokenHash" = ${tokenHash}
      FOR UPDATE
    `;

    const visitor = rows[0];

    if (!visitor) return;

    const record =
      await tx.intelligenceVisitor.findUnique({
        where: { id: visitor.id },
      });

    if (!record || record.revokedAt) return;

    const now = new Date();

    const revokedAt = new Date(Math.max(
      now.getTime(),
      record.consentedAt.getTime()
    ));

    await tx.intelligenceVisitor.update({
      where: { id: visitor.id },
      data: { revokedAt },
    });

    await tx.$executeRaw`
      UPDATE "IntelligenceSession"
      SET "endedAt" = GREATEST(
        "lastActivityAt", ${revokedAt}
      )
      WHERE "visitorId" = ${visitor.id}
        AND "endedAt" IS NULL
    `;

    await tx.$executeRaw`
      UPDATE "IntelligenceContactLink"
      SET
        "status" = 'REVOKED',
        "revokedAt" = GREATEST(
          "linkedAt", ${revokedAt}
        )
      WHERE "visitorId" = ${visitor.id}
        AND "status" = 'ACTIVE'
    `;
  }, {
    maxWait: 5000,
    timeout: 15000,
  });
}
