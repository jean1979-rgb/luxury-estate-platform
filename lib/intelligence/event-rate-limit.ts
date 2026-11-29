import "server-only";

import type { Prisma } from "@prisma/client";
import type { IntelligenceEventInput } from "./events";

export const INTELLIGENCE_RATE_LIMITS = {
  eventsPerMinute: 60,
  eventsPerHour: 1200,
  activeSecondsPerMinute: 60,
  activeSecondsPerHour: 3600,
} as const;

export class IntelligenceRateLimitError extends Error {
  constructor(
    public readonly retryAfter: number
  ) {
    super("EVENT_RATE_LIMIT_EXCEEDED");
    this.name = "IntelligenceRateLimitError";
  }
}

export async function enforceIntelligenceEventRateLimit(
  tx: Prisma.TransactionClient,
  visitorId: string,
  event: IntelligenceEventInput,
  now: Date = new Date()
): Promise<void> {
  const minuteAgo = new Date(
    now.getTime() - 60_000
  );

  const hourAgo = new Date(
    now.getTime() - 3_600_000
  );

  const rows = await tx.$queryRaw<Array<{
    minuteCount: number;
    hourCount: number;
    minuteActiveSeconds: number;
    hourActiveSeconds: number;
  }>>`
    SELECT
      COUNT(*) FILTER (
        WHERE e."receivedAt" > ${minuteAgo}
      )::integer AS "minuteCount",

      COUNT(*)::integer AS "hourCount",

      COALESCE(
        SUM(
          CASE
            WHEN e."type" = 'ENGAGEMENT_RECORDED'
              AND e."receivedAt" > ${minuteAgo}
            THEN (
              e."metadata"->>'activeSeconds'
            )::integer
            ELSE 0
          END
        ),
        0
      )::integer AS "minuteActiveSeconds",

      COALESCE(
        SUM(
          CASE
            WHEN e."type" = 'ENGAGEMENT_RECORDED'
            THEN (
              e."metadata"->>'activeSeconds'
            )::integer
            ELSE 0
          END
        ),
        0
      )::integer AS "hourActiveSeconds"

    FROM "IntelligenceEvent" e

    INNER JOIN "IntelligenceSession" s
      ON s."id" = e."sessionId"

    WHERE s."visitorId" = ${visitorId}
      AND e."receivedAt" > ${hourAgo}
  `;

  const usage = rows[0];

  if (!usage) {
    throw new Error(
      "INTELLIGENCE_RATE_LIMIT_UNAVAILABLE"
    );
  }

  if (
    usage.hourCount >=
    INTELLIGENCE_RATE_LIMITS.eventsPerHour
  ) {
    throw new IntelligenceRateLimitError(3600);
  }

  if (
    usage.minuteCount >=
    INTELLIGENCE_RATE_LIMITS.eventsPerMinute
  ) {
    throw new IntelligenceRateLimitError(60);
  }

  if (event.type === "ENGAGEMENT_RECORDED") {
    const seconds = event.metadata?.activeSeconds;

    if (
      typeof seconds !== "number" ||
      !Number.isInteger(seconds) ||
      seconds < 1 ||
      seconds > 30
    ) {
      throw new Error("INVALID_ACTIVE_SECONDS");
    }

    if (
      usage.hourActiveSeconds + seconds >
      INTELLIGENCE_RATE_LIMITS.activeSecondsPerHour
    ) {
      throw new IntelligenceRateLimitError(3600);
    }

    if (
      usage.minuteActiveSeconds + seconds >
      INTELLIGENCE_RATE_LIMITS.activeSecondsPerMinute
    ) {
      throw new IntelligenceRateLimitError(60);
    }
  }
}
