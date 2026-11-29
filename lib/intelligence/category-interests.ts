import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  getModulePermissions,
  ModuleAccessError,
} from "@/lib/modules/access";
import { isModuleCategory } from "@/lib/modules/config";
import { INTELLIGENCE_CONSENT_VERSION } from "./consent-contract";
import type { IntelligencePeriod } from "./admin-overview";

type InterestRow = {
  firstCategory: string;
  secondCategory: string;
  visitors: bigint;
};

export async function getCategoryInterests(
  days: IntelligencePeriod,
  role: "ADMIN" | "BROKER"
) {
  if (![7, 30, 90].includes(days)) return [];

  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);
  const consentSince = new Date(now.getTime() - 30 * 86400000);

  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== role) {
      throw new ModuleAccessError("Acceso no autorizado.", 403);
    }

    const permissions = await getModulePermissions(actor, tx);
    const allowedCategories = permissions.map(item => item.category);

    if (allowedCategories.length < 2) return [];

    const rows = await tx.$queryRaw<InterestRow[]>`
      WITH eligible AS (
        SELECT DISTINCT s."visitorId", e.category
        FROM "IntelligenceEvent" e
        JOIN "IntelligenceSession" s
          ON s.id = e."sessionId"
        JOIN "IntelligenceVisitor" v
          ON v.id = s."visitorId"
        WHERE e.type = 'ASSET_VIEWED'
          AND e."occurredAt" >= ${since}
          AND e."occurredAt" <= ${now}
          AND v."revokedAt" IS NULL
          AND v."consentVersion" = ${INTELLIGENCE_CONSENT_VERSION}
          AND v."consentedAt" > ${consentSince}
          AND v."consentedAt" <= ${now}
          AND e."occurredAt" >= v."consentedAt"
          AND e.category = ANY(${allowedCategories}::text[])
          AND (
            (
              e.category = 'REAL_ESTATE'
              AND e."listingId" IS NULL
              AND EXISTS (
                SELECT 1 FROM "BrokerProperty" p
                WHERE p.id = e."propertyId"
                  AND p.published = true
                  AND (
                    ${role} = 'ADMIN'
                    OR p."ownerBrokerId" = ${actor.id}
                  )
              )
            )
            OR (
              e.category <> 'REAL_ESTATE'
              AND e."propertyId" IS NULL
              AND EXISTS (
                SELECT 1 FROM "Listing" l
                WHERE l.id = e."listingId"
                  AND l.category = e.category
                  AND l.status = 'PUBLISHED'
                  AND (
                    ${role} = 'ADMIN'
                    OR l."ownerId" = ${actor.id}
                  )
              )
            )
          )
      )
      SELECT
        a.category AS "firstCategory",
        b.category AS "secondCategory",
        COUNT(*) AS visitors
      FROM eligible a
      JOIN eligible b
        ON a."visitorId" = b."visitorId"
        AND a.category < b.category
      GROUP BY a.category, b.category
      HAVING COUNT(*) >= 5
      ORDER BY visitors DESC, a.category, b.category
      LIMIT 21
    `;

    return rows.filter(row =>
      isModuleCategory(row.firstCategory) &&
      isModuleCategory(row.secondCategory)
    ).map(row => ({
      firstCategory: row.firstCategory,
      secondCategory: row.secondCategory,
      visitors: Number(row.visitors),
    }));

  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });
}
