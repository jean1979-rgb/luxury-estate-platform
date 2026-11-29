import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  getModulePermissions,
  ModuleAccessError,
} from "@/lib/modules/access";
import { isModuleCategory } from "@/lib/modules/config";
import { INTELLIGENCE_CONSENT_VERSION } from "./consent-contract";
import { calculateIntelligenceIntent } from "./intent-score";
import { supportsIntelligence360 } from "./events";
import { readYachtScenes360 } from "@/lib/listings/yacht-scenes360";
import type { IntelligencePeriod } from "./admin-overview";

type SignalRow = {
  assetViews: bigint;
  sessions: bigint;
  photoViews: bigint;
  videoOpens: bigint;
  viewer360Interactions: bigint;
  activeSeconds: bigint;
  informationRequests: bigint;
};

export function summarizeIntentSignals(
  rows: SignalRow[],
  videoAvailable: boolean,
  viewer360Available: boolean
) {
  const distribution = {
    NONE: 0,
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    VERY_HIGH: 0,
  };

  let totalScore = 0;
  let informationRequests = 0;

  for (const row of rows) {
    const result = calculateIntelligenceIntent({
      assetViews: Number(row.assetViews),
      sessions: Number(row.sessions),
      photoViews: Number(row.photoViews),
      videoOpens: Number(row.videoOpens),
      viewer360Interactions: Number(row.viewer360Interactions),
      activeSeconds: Number(row.activeSeconds),
      informationRequests: Number(row.informationRequests),
      videoAvailable,
      viewer360Available,
    });

    distribution[result.level]++;
    totalScore += result.score;

    if (result.informationRequested) {
      informationRequests++;
    }
  }

  const visitors = rows.length;

  return {
    visitors,
    averageScore: visitors
      ? Math.round(totalScore / visitors)
      : 0,
    distribution,
    highIntentVisitors:
      distribution.HIGH + distribution.VERY_HIGH,
    informationRequests,
    videoAvailable,
    viewer360Available,
  };
}

export async function getAssetIntentSummary(
  days: IntelligencePeriod,
  category: string,
  assetId: string,
  role: "ADMIN" | "BROKER"
) {
  if (
    !isModuleCategory(category) ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(assetId) ||
    ![7, 30, 90].includes(days)
  ) {
    return null;
  }

  const now = new Date();
  const since = new Date(now.getTime() - days * 86400000);
  const consentSince = new Date(now.getTime() - 30 * 86400000);

  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== role) {
      throw new ModuleAccessError("Acceso no autorizado.", 403);
    }

    const permissions = await getModulePermissions(actor, tx);

    if (!permissions.some(item => item.category === category)) {
      return null;
    }

    let videoAvailable = false;
    let viewer360Available = false;

    if (category === "REAL_ESTATE") {
      const property = await tx.brokerProperty.findFirst({
        where: {
          id: assetId,
          published: true,
          ...(role === "BROKER" ? {
            ownerBrokerId: actor.id,
          } : {}),
        },
        select: {
          videoUrl: true,
          _count: { select: { sceneItems: true } },
        },
      });

      if (!property) return null;

      videoAvailable = Boolean(property.videoUrl?.trim());
      viewer360Available = property._count.sceneItems > 0;

    } else {
      const listing = await tx.listing.findFirst({
        where: {
          id: assetId,
          category,
          status: "PUBLISHED",
          ...(role === "BROKER" ? {
            ownerId: actor.id,
          } : {}),
        },
        select: {
          specifications: true,
        },
      });

      if (!listing) return null;

      viewer360Available =
        supportsIntelligence360(category) &&
        readYachtScenes360(listing.specifications).length > 0;
    }

    const rows = await tx.$queryRaw<SignalRow[]>`
      SELECT
        COUNT(*) FILTER (
          WHERE e.type = 'ASSET_VIEWED'
        ) AS "assetViews",

        COUNT(DISTINCT e."sessionId") AS sessions,

        COUNT(DISTINCT e.metadata->>'photoIndex') FILTER (
          WHERE e.type = 'PHOTO_VIEWED'
            AND e.metadata->>'photoIndex' ~ '^[0-9]{1,3}$'
        ) AS "photoViews",

        COUNT(DISTINCT e."sessionId") FILTER (
          WHERE e.type = 'VIDEO_OPENED'
        ) AS "videoOpens",

        COUNT(*) FILTER (
          WHERE e.type = 'VIEWER360_ENGAGED'
        ) AS "viewer360Interactions",

        COALESCE(SUM(
          CASE
            WHEN e.type = 'ENGAGEMENT_RECORDED'
              AND e.metadata->>'activeSeconds'
                ~ '^([1-9]|[12][0-9]|30)$'
            THEN (e.metadata->>'activeSeconds')::integer
            ELSE 0
          END
        ), 0) AS "activeSeconds",

        COUNT(DISTINCT e.type) FILTER (
          WHERE e.type = 'INFORMATION_REQUESTED'
        ) AS "informationRequests"

      FROM "IntelligenceEvent" e

      JOIN "IntelligenceSession" s
        ON s.id = e."sessionId"

      JOIN "IntelligenceVisitor" v
        ON v.id = s."visitorId"

      WHERE e.category = ${category}
        AND (
          (
            ${category} = 'REAL_ESTATE'
            AND e."propertyId" = ${assetId}
            AND e."listingId" IS NULL
          )
          OR (
            ${category} <> 'REAL_ESTATE'
            AND e."listingId" = ${assetId}
            AND e."propertyId" IS NULL
          )
        )
        AND e."occurredAt" >= ${since}
        AND e."occurredAt" <= ${now}
        AND v."revokedAt" IS NULL
        AND v."consentVersion" = ${INTELLIGENCE_CONSENT_VERSION}
        AND v."consentedAt" > ${consentSince}
        AND v."consentedAt" <= ${now}
        AND e."occurredAt" >= v."consentedAt"

      GROUP BY s."visitorId"
    `;

    return summarizeIntentSignals(
      rows,
      videoAvailable,
      viewer360Available
    );

  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });
}
