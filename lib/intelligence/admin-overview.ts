import "server-only";

import { prisma } from "@/lib/prisma";
import { requireModuleActor, ModuleAccessError, getModulePermissions } from "@/lib/modules/access";
import { MODULE_CATEGORIES } from "@/lib/modules/config";
import { INTELLIGENCE_CONSENT_VERSION } from "./consent-contract";

export type IntelligencePeriod = 7 | 30 | 90;

export function parseIntelligencePeriod(
  value: unknown
): IntelligencePeriod {
  if (value === "7") return 7;
  if (value === "90") return 90;
  return 30;
}

type OverviewRow = {
  visitors: bigint;
  returningVisitors: bigint;
  sessions: bigint;
  pageViews: bigint;
  assetViews: bigint;
  photoViews: bigint;
  videoOpens: bigint;
  viewer360Opens: bigint;
  viewer360Interactions: bigint;
  activeSeconds: bigint;
};

type DailyRow = {
  day: string;
  visitors: bigint;
  sessions: bigint;
  assetViews: bigint;
  activeSeconds: bigint;
};

type CategoryRow = {
  category: string;
  visitors: bigint;
  assetViews: bigint;
  photoViews: bigint;
  videoOpens: bigint;
  viewer360Opens: bigint;
  activeSeconds: bigint;
};

async function getIntelligenceOverview(
  days: IntelligencePeriod,
  role: "ADMIN" | "BROKER"
) {

  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);
  const consentSince = new Date(now.getTime() - 30 * 86400000);

  const { rows, allowedCategories } = await prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== role) {
      throw new ModuleAccessError("Acceso no autorizado.", 403);
    }

    const permissions = await getModulePermissions(actor, tx);
    const allowedCategories = permissions.map(item => item.category);

    const rows = await Promise.all([
    tx.$queryRaw<OverviewRow[]>`
      WITH eligible AS (
        SELECT e.*, s."visitorId"
        FROM "IntelligenceEvent" e
        JOIN "IntelligenceSession" s ON s.id = e."sessionId"
        JOIN "IntelligenceVisitor" v ON v.id = s."visitorId"
        WHERE e."occurredAt" >= ${since}
          AND e."occurredAt" <= ${now}
          AND v."revokedAt" IS NULL
          AND v."consentVersion" = ${INTELLIGENCE_CONSENT_VERSION}
          AND v."consentedAt" > ${consentSince}
          AND v."consentedAt" <= ${now}
          AND (
            ${role} = 'ADMIN'
            OR (
              e.category = ANY(${allowedCategories}::text[])
              AND (
                (
                  e.category = 'REAL_ESTATE'
                  AND e."listingId" IS NULL
                  AND EXISTS (
                    SELECT 1 FROM "BrokerProperty" bp
                    WHERE bp.id = e."propertyId"
                      AND bp."ownerBrokerId" = ${actor.id}
                      AND bp.published = true
                  )
                )
                OR (
                  e.category <> 'REAL_ESTATE'
                  AND e."propertyId" IS NULL
                  AND EXISTS (
                    SELECT 1 FROM "Listing" bl
                    WHERE bl.id = e."listingId"
                      AND bl."ownerId" = ${actor.id}
                      AND bl.category = e.category
                      AND bl.status = 'PUBLISHED'
                  )
                )
              )
            )
          )

      ),
      recurring AS (
        SELECT "visitorId"
        FROM eligible
        GROUP BY "visitorId"
        HAVING COUNT(DISTINCT "sessionId") > 1
      )
      SELECT
        COUNT(DISTINCT "visitorId") AS visitors,
        (SELECT COUNT(*) FROM recurring) AS "returningVisitors",
        COUNT(DISTINCT "sessionId") AS sessions,
        COUNT(*) FILTER (WHERE type = 'PAGE_VIEWED') AS "pageViews",
        COUNT(*) FILTER (WHERE type = 'ASSET_VIEWED') AS "assetViews",
        COUNT(*) FILTER (WHERE type = 'PHOTO_VIEWED') AS "photoViews",
        COUNT(*) FILTER (WHERE type = 'VIDEO_OPENED') AS "videoOpens",
        COUNT(*) FILTER (WHERE type = 'VIEWER360_OPENED') AS "viewer360Opens",
        COUNT(*) FILTER (WHERE type = 'VIEWER360_ENGAGED') AS "viewer360Interactions",
        COALESCE(SUM(
          CASE WHEN type = 'ENGAGEMENT_RECORDED'
            AND metadata->>'activeSeconds' ~ '^([1-9]|[12][0-9]|30)$'
          THEN (metadata->>'activeSeconds')::integer ELSE 0 END
        ), 0) AS "activeSeconds"
      FROM eligible
    `,
    tx.$queryRaw<CategoryRow[]>`
      SELECT
        e.category,
        COUNT(DISTINCT s."visitorId") AS visitors,
        COUNT(*) FILTER (WHERE e.type = 'ASSET_VIEWED') AS "assetViews",
        COUNT(*) FILTER (WHERE e.type = 'PHOTO_VIEWED') AS "photoViews",
        COUNT(*) FILTER (WHERE e.type = 'VIDEO_OPENED') AS "videoOpens",
        COUNT(*) FILTER (WHERE e.type = 'VIEWER360_OPENED') AS "viewer360Opens",
        COALESCE(SUM(
          CASE WHEN e.type = 'ENGAGEMENT_RECORDED'
            AND e.metadata->>'activeSeconds' ~ '^([1-9]|[12][0-9]|30)$'
          THEN (e.metadata->>'activeSeconds')::integer ELSE 0 END
        ), 0) AS "activeSeconds"
      FROM "IntelligenceEvent" e
      JOIN "IntelligenceSession" s ON s.id = e."sessionId"
      JOIN "IntelligenceVisitor" v ON v.id = s."visitorId"
      WHERE e."occurredAt" >= ${since}
        AND e."occurredAt" <= ${now}
        AND v."revokedAt" IS NULL
        AND v."consentVersion" = ${INTELLIGENCE_CONSENT_VERSION}
        AND v."consentedAt" > ${consentSince}
        AND v."consentedAt" <= ${now}
          AND (
            ${role} = 'ADMIN'
            OR (
              e.category = ANY(${allowedCategories}::text[])
              AND (
                (
                  e.category = 'REAL_ESTATE'
                  AND e."listingId" IS NULL
                  AND EXISTS (
                    SELECT 1 FROM "BrokerProperty" bp
                    WHERE bp.id = e."propertyId"
                      AND bp."ownerBrokerId" = ${actor.id}
                      AND bp.published = true
                  )
                )
                OR (
                  e.category <> 'REAL_ESTATE'
                  AND e."propertyId" IS NULL
                  AND EXISTS (
                    SELECT 1 FROM "Listing" bl
                    WHERE bl.id = e."listingId"
                      AND bl."ownerId" = ${actor.id}
                      AND bl.category = e.category
                      AND bl.status = 'PUBLISHED'
                  )
                )
              )
            )
          )

        AND e.category IS NOT NULL
      GROUP BY e.category
    `,
    tx.$queryRaw<DailyRow[]>`
      SELECT
        to_char(
          e."occurredAt",
          'YYYY-MM-DD'
        ) AS day,
        COUNT(DISTINCT s."visitorId") AS visitors,
        COUNT(DISTINCT e."sessionId") AS sessions,
        COUNT(*) FILTER (
          WHERE e.type = 'ASSET_VIEWED'
        ) AS "assetViews",
        COALESCE(SUM(
          CASE WHEN e.type = 'ENGAGEMENT_RECORDED'
            AND e.metadata->>'activeSeconds' ~ '^([1-9]|[12][0-9]|30)$'
          THEN (e.metadata->>'activeSeconds')::integer
          ELSE 0 END
        ), 0) AS "activeSeconds"
      FROM "IntelligenceEvent" e
      JOIN "IntelligenceSession" s ON s.id = e."sessionId"
      JOIN "IntelligenceVisitor" v ON v.id = s."visitorId"
      WHERE e."occurredAt" >= ${since}
        AND e."occurredAt" <= ${now}
        AND v."revokedAt" IS NULL
        AND v."consentVersion" = ${INTELLIGENCE_CONSENT_VERSION}
        AND v."consentedAt" > ${consentSince}
        AND v."consentedAt" <= ${now}
          AND (
            ${role} = 'ADMIN'
            OR (
              e.category = ANY(${allowedCategories}::text[])
              AND (
                (
                  e.category = 'REAL_ESTATE'
                  AND e."listingId" IS NULL
                  AND EXISTS (
                    SELECT 1 FROM "BrokerProperty" bp
                    WHERE bp.id = e."propertyId"
                      AND bp."ownerBrokerId" = ${actor.id}
                      AND bp.published = true
                  )
                )
                OR (
                  e.category <> 'REAL_ESTATE'
                  AND e."propertyId" IS NULL
                  AND EXISTS (
                    SELECT 1 FROM "Listing" bl
                    WHERE bl.id = e."listingId"
                      AND bl."ownerId" = ${actor.id}
                      AND bl.category = e.category
                      AND bl.status = 'PUBLISHED'
                  )
                )
              )
            )
          )

      GROUP BY 1
      ORDER BY 1
    `
  ]);
    return { rows, allowedCategories };
  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });

  const [overviewRows, categoryRows, dailyRows] = rows;

  const dailyByDate = new Map(
    dailyRows.map(item => [item.day, item])
  );

  const completeDays: DailyRow[] = [];

  const cursor = new Date(since);
  cursor.setUTCHours(0, 0, 0, 0);

  while (cursor <= now) {
    const day = cursor.toISOString().slice(0, 10);

    completeDays.push(dailyByDate.get(day) ?? {
      day,
      visitors: BigInt(0),
      sessions: BigInt(0),
      assetViews: BigInt(0),
      activeSeconds: BigInt(0),
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const row = overviewRows[0];

  if (!row) throw new Error("INTELLIGENCE_OVERVIEW_UNAVAILABLE");

  return {
    days,
    enabled: process.env.INTELLIGENCE_ENABLED === "true",
    visitors: Number(row.visitors),
    returningVisitors: Number(row.returningVisitors),
    sessions: Number(row.sessions),
    pageViews: Number(row.pageViews),
    assetViews: Number(row.assetViews),
    photoViews: Number(row.photoViews),
    videoOpens: Number(row.videoOpens),
    viewer360Opens: Number(row.viewer360Opens),
    viewer360Interactions: Number(row.viewer360Interactions),
    activeSeconds: Number(row.activeSeconds),
    daily: completeDays.map(item => ({
      day: item.day,
      visitors: Number(item.visitors),
      sessions: Number(item.sessions),
      assetViews: Number(item.assetViews),
      activeSeconds: Number(item.activeSeconds),
    })),
    categories: MODULE_CATEGORIES.filter(category =>
      allowedCategories.includes(category)
    ).map(category => {
      const data = categoryRows.find(item => item.category === category);

      return {
        category,
        visitors: Number(data?.visitors ?? 0),
        assetViews: Number(data?.assetViews ?? 0),
        photoViews: Number(data?.photoViews ?? 0),
        videoOpens: Number(data?.videoOpens ?? 0),
        viewer360Opens: Number(data?.viewer360Opens ?? 0),
        activeSeconds: Number(data?.activeSeconds ?? 0),
      };
    }),
  };
}


export function getAdminIntelligenceOverview(days: IntelligencePeriod) {
  return getIntelligenceOverview(days, "ADMIN");
}

export function getBrokerIntelligenceOverview(days: IntelligencePeriod) {
  return getIntelligenceOverview(days, "BROKER");
}
