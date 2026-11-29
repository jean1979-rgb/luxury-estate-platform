import "server-only";

import { prisma } from "@/lib/prisma";

import {
  validateIntelligenceEvent,
} from "./event-validation";

import {
  validateIntelligenceAsset,
} from "./asset-validation";

import {
  enforceIntelligenceEventRateLimit,
} from "./event-rate-limit";

import {
  lockIntelligenceVisitor,
  resolveIntelligenceSession,
} from "./session-service";

export type IntelligenceEventResult =
  | { status: "RECORDED" }
  | { status: "DUPLICATE" }
  | { status: "NO_CONSENT" }
  | { status: "DISABLED" };

export async function recordIntelligenceEvent(
  cookieValue: string | undefined,
  input: unknown,
  source: "CLIENT" | "SERVER" = "CLIENT"
): Promise<IntelligenceEventResult> {
  if (process.env.INTELLIGENCE_ENABLED !== "true") {
    return { status: "DISABLED" };
  }

  const event = validateIntelligenceEvent(input, source);

  if (!cookieValue) {
    return { status: "NO_CONSENT" };
  }

  return prisma.$transaction(
    async (tx): Promise<IntelligenceEventResult> => {
      const visitorId = await lockIntelligenceVisitor(
        tx,
        cookieValue
      );

      if (!visitorId) {
        return { status: "NO_CONSENT" };
      }

      await tx.$queryRaw<Array<{ locked: number }>>`
        SELECT 1 AS locked
        FROM pg_advisory_xact_lock(
          hashtextextended(
            ${"pem-intelligence-event:" + event.eventId},
            0::bigint
          )
        )
      `;

      const existing =
        await tx.intelligenceEvent.findUnique({
          where: {
            eventId: event.eventId,
          },
          select: {
            id: true,
          },
        });

      if (existing) {
        return { status: "DUPLICATE" };
      }

      await enforceIntelligenceEventRateLimit(
        tx,
        visitorId,
        event
      );

      await validateIntelligenceAsset(tx, event);

      const session = await resolveIntelligenceSession(
        tx,
        cookieValue
      );

      if (!session) {
        return { status: "NO_CONSENT" };
      }

      const now = new Date();

      await tx.intelligenceEvent.create({
        data: {
          eventId: event.eventId,
          sessionId: session.sessionId,
          category: event.category,
          propertyId: event.propertyId,
          listingId: event.listingId,
          type: event.type,
          occurredAt: now,
          receivedAt: now,
          ...(event.metadata
            ? { metadata: event.metadata }
            : {}),
        },
        select: {
          id: true,
        },
      });

      return { status: "RECORDED" };
    },
    {
      isolationLevel: "ReadCommitted",
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
