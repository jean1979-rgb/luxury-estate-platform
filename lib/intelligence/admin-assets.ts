import "server-only";

import { prisma } from "@/lib/prisma";
import { requireModuleActor, ModuleAccessError, getModulePermissions } from "@/lib/modules/access";
import { isModuleCategory, type ModuleCategory } from "@/lib/modules/config";
import { INTELLIGENCE_CONSENT_VERSION } from "./consent-contract";
import type { IntelligencePeriod } from "./admin-overview";

type AssetRow = {
  id: string;
  category: string;
  title: string;
  visitors: bigint;
  returningVisitors: bigint;
  sessions: bigint;
  assetViews: bigint;
  galleryOpens: bigint;
  photoViews: bigint;
  videoOpens: bigint;
  viewer360Opens: bigint;
  viewer360Interactions: bigint;
  sceneChanges: bigint;
  activeSeconds: bigint;
};

type PhotoRow = {
  photoIndex: number;
  views: bigint;
  visitors: bigint;
};

type SurfaceRow = {
  surface: string;
  activeSeconds: bigint;
};

type SceneRow = {
  sceneId: string;
  views: bigint;
  visitors: bigint;
};

export type IntelligenceAssetSelection = {
  category: ModuleCategory;
  id: string;
};

export function parseIntelligenceAsset(
  value: unknown
): IntelligenceAssetSelection | null {
  if (typeof value !== "string") return null;

  const parts = value.split(":");

  if (parts.length !== 2) return null;

  const [category, id] = parts;

  if (!isModuleCategory(category)) return null;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return null;

  return { category, id };
}

async function getIntelligenceAssets(
  days: IntelligencePeriod,
  category: ModuleCategory | null,
  selected: IntelligenceAssetSelection | null,
  role: "ADMIN" | "BROKER"
) {

  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);
  const consentSince = new Date(now.getTime() - 30 * 86400000);

  const selectedCategory = selected?.category ?? "";
  const selectedId = selected?.id ?? "";
  const filterCategory = category ?? "";

  const [ranking, detail, photos, surfaces, scenes] =
    await prisma.$transaction(async tx => {
      const actor = await requireModuleActor(tx);

      if (actor.role !== role) {
        throw new ModuleAccessError("Acceso no autorizado.", 403);
      }

      const permissions = await getModulePermissions(actor, tx);
      const allowedCategories = permissions.map(item => item.category);

      if (
        role === "BROKER" &&
        (
          (category && !allowedCategories.includes(category)) ||
          (selected && !allowedCategories.includes(selected.category))
        )
      ) {
        throw new ModuleAccessError("Categoria no autorizada.", 403);
      }


      const rows = await tx.$queryRaw<AssetRow[]>`
        WITH eligible AS (
          SELECT
            e.*,
            s."visitorId",
            COALESCE(e."propertyId", e."listingId") AS "assetId",
            COALESCE(p.title, l.title) AS "assetTitle"
          FROM "IntelligenceEvent" e
          JOIN "IntelligenceSession" s ON s.id = e."sessionId"
          JOIN "IntelligenceVisitor" v ON v.id = s."visitorId"
          LEFT JOIN "BrokerProperty" p
            ON p.id = e."propertyId"
            AND p.published = true
          LEFT JOIN "Listing" l
            ON l.id = e."listingId"
            AND l.status = 'PUBLISHED'
            AND l.category = e.category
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

            AND (
              (p.id IS NOT NULL AND e.category = 'REAL_ESTATE')
              OR (l.id IS NOT NULL AND e.category <> 'REAL_ESTATE')
            )
            AND (
              ${filterCategory} = ''
              OR e.category::text = ${filterCategory}
              OR (
                e.category::text = ${selectedCategory}
                AND COALESCE(e."propertyId", e."listingId") = ${selectedId}
              )
            )
        ),
        recurring AS (
          SELECT category, "assetId", "visitorId"
          FROM eligible
          GROUP BY category, "assetId", "visitorId"
          HAVING COUNT(DISTINCT "sessionId") > 1
        ),
        recurring_counts AS (
          SELECT category, "assetId", COUNT(*) AS total
          FROM recurring
          GROUP BY category, "assetId"
        ),
        totals AS (
          SELECT
            e."assetId" AS id,
            e.category::text AS category,
            MAX(e."assetTitle") AS title,
            COUNT(DISTINCT e."visitorId") AS visitors,
            COALESCE(MAX(r.total), 0) AS "returningVisitors",
            COUNT(DISTINCT e."sessionId") AS sessions,
            COUNT(*) FILTER (WHERE e.type = 'ASSET_VIEWED') AS "assetViews",
            COUNT(*) FILTER (WHERE e.type = 'PHOTO_GALLERY_OPENED') AS "galleryOpens",
            COUNT(*) FILTER (WHERE e.type = 'PHOTO_VIEWED') AS "photoViews",
            COUNT(*) FILTER (WHERE e.type = 'VIDEO_OPENED') AS "videoOpens",
            COUNT(*) FILTER (WHERE e.type = 'VIEWER360_OPENED') AS "viewer360Opens",
            COUNT(*) FILTER (WHERE e.type = 'VIEWER360_ENGAGED') AS "viewer360Interactions",
            COUNT(*) FILTER (WHERE e.type = 'VIEWER360_SCENE_CHANGED') AS "sceneChanges",
            COALESCE(SUM(
              CASE WHEN e.type = 'ENGAGEMENT_RECORDED'
                AND e.metadata->>'activeSeconds' ~ '^([1-9]|[12][0-9]|30)$'
              THEN (e.metadata->>'activeSeconds')::integer
              ELSE 0 END
            ), 0) AS "activeSeconds"
          FROM eligible e
          LEFT JOIN recurring_counts r
            ON r.category = e.category
            AND r."assetId" = e."assetId"
          GROUP BY e.category, e."assetId"
        )
        SELECT *
        FROM totals
        WHERE (
          ${filterCategory} = ''
          OR category = ${filterCategory}
        )
        OR (
          category = ${selectedCategory}
          AND id = ${selectedId}
        )
        ORDER BY
          (category = ${selectedCategory}
            AND id = ${selectedId}) DESC,
          "assetViews" DESC,
          visitors DESC,
          "activeSeconds" DESC,
          category,
          id
        LIMIT 101
      `;

      const selectedRow = selected
        ? rows.find(row =>
            row.id === selected.id &&
            row.category === selected.category
          ) ?? null
        : null;

      const rankedRows = rows
        .filter(row => !category || row.category === category)
        .sort((a, b) =>
          Number(b.assetViews) - Number(a.assetViews) ||
          Number(b.visitors) - Number(a.visitors) ||
          Number(b.activeSeconds) - Number(a.activeSeconds) ||
          a.category.localeCompare(b.category) ||
          a.id.localeCompare(b.id)
        )
        .slice(0, 100);

      if (!selectedRow || !selected) {
        return [
          rankedRows,
          selectedRow,
          [] as PhotoRow[],
          [] as SurfaceRow[],
          [] as SceneRow[],
        ] as const;
      }

      const breakdown = await tx.$queryRaw<{
        kind: string;
        value: string;
        total: bigint;
        visitors: bigint;
      }[]>`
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

            AND e.category::text = ${selectedCategory}
            AND COALESCE(e."propertyId", e."listingId") = ${selectedId}
        )
        SELECT
          'PHOTO' AS kind,
          metadata->>'photoIndex' AS value,
          COUNT(*) AS total,
          COUNT(DISTINCT "visitorId") AS visitors
        FROM eligible
        WHERE type = 'PHOTO_VIEWED'
          AND metadata->>'photoIndex' ~ '^[0-9]{1,3}$'
        GROUP BY 2

        UNION ALL

        SELECT
          'SURFACE' AS kind,
          metadata->>'surface' AS value,
          SUM(
            CASE WHEN metadata->>'activeSeconds' ~ '^([1-9]|[12][0-9]|30)$'
              THEN (metadata->>'activeSeconds')::integer
              ELSE 0 END
          ) AS total,
          COUNT(DISTINCT "visitorId") AS visitors
        FROM eligible
        WHERE type = 'ENGAGEMENT_RECORDED'
          AND metadata->>'surface' IN ('PAGE','GALLERY','VIDEO','VIEWER360')
        GROUP BY 2

        UNION ALL

        SELECT
          'SCENE' AS kind,
          metadata->>'sceneId' AS value,
          COUNT(*) AS total,
          COUNT(DISTINCT "visitorId") AS visitors
        FROM eligible
        WHERE type = 'VIEWER360_SCENE_CHANGED'
          AND metadata->>'sceneId' ~ '^[a-zA-Z0-9_-]{1,128}$'
        GROUP BY 2
      `;

      return [
        rankedRows,
        selectedRow,
        breakdown.filter(r => r.kind === "PHOTO").map(r => ({
          photoIndex: Number(r.value),
          views: r.total,
          visitors: r.visitors,
        })),
        breakdown.filter(r => r.kind === "SURFACE").map(r => ({
          surface: r.value,
          activeSeconds: r.total,
        })),
        breakdown.filter(r => r.kind === "SCENE").map(r => ({
          sceneId: r.value,
          views: r.total,
          visitors: r.visitors,
        })),
      ] as const;

    }, {
      isolationLevel: "RepeatableRead",
      maxWait: 5000,
      timeout: 15000,
    });

  function serialize(row: AssetRow) {
    return {
      id: row.id,
      category: row.category,
      title: row.title,
      visitors: Number(row.visitors),
      returningVisitors: Number(row.returningVisitors),
      sessions: Number(row.sessions),
      assetViews: Number(row.assetViews),
      galleryOpens: Number(row.galleryOpens),
      photoViews: Number(row.photoViews),
      videoOpens: Number(row.videoOpens),
      viewer360Opens: Number(row.viewer360Opens),
      viewer360Interactions: Number(row.viewer360Interactions),
      sceneChanges: Number(row.sceneChanges),
      activeSeconds: Number(row.activeSeconds),
    };
  }

  return {
    ranking: ranking.map(serialize),
    detail: detail ? serialize(detail) : null,
    photos: photos.map(row => ({
      photoIndex: row.photoIndex,
      views: Number(row.views),
      visitors: Number(row.visitors),
    })).sort((a, b) => b.views - a.views || a.photoIndex - b.photoIndex),
    surfaces: surfaces.map(row => ({
      surface: row.surface,
      activeSeconds: Number(row.activeSeconds),
    })),
    scenes: scenes.map(row => ({
      sceneId: row.sceneId,
      views: Number(row.views),
      visitors: Number(row.visitors),
    })).sort((a, b) => b.views - a.views),
  };
}


export function getAdminIntelligenceAssets(
  days: IntelligencePeriod,
  category: ModuleCategory | null,
  selected: IntelligenceAssetSelection | null
) {
  return getIntelligenceAssets(days, category, selected, "ADMIN");
}

export function getBrokerIntelligenceAssets(
  days: IntelligencePeriod,
  category: ModuleCategory | null,
  selected: IntelligenceAssetSelection | null
) {
  return getIntelligenceAssets(days, category, selected, "BROKER");
}
