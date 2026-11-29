import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireConciergeActor,
  requireInquiryAccess,
} from "@/lib/concierge/access";
import { hasActiveIntelligenceConsent } from "./consent-contract";

export async function getConciergeIntelligenceHistory(
  inquiryId: string
) {
  const actor = await requireConciergeActor();

  const inquiry = await requireInquiryAccess(
    actor,
    inquiryId
  );

  const empty = {
    linked: false,
    events: [],
  };

  if (!inquiry.propertyId && !inquiry.listingId) {
    return empty;
  }

  const links = await prisma.intelligenceContactLink.findMany({
    where: {
      inquiryId: inquiry.id,
      contactId: inquiry.contactId,
      status: "ACTIVE",
      revokedAt: null,
    },
    select: {
      visitorId: true,
      linkedAt: true,
      visitor: {
        select: {
          consentVersion: true,
          consentedAt: true,
          revokedAt: true,
        },
      },
    },
  });

  const valid = links.filter(link =>
    hasActiveIntelligenceConsent(link.visitor)
  );

  if (!valid.length) return empty;

  const now = new Date();

  const events = await prisma.intelligenceEvent.findMany({
    where: {
      category: inquiry.category,
      propertyId: inquiry.propertyId,
      listingId: inquiry.listingId,
      occurredAt: { lte: now },
      OR: valid.map(link => ({
        session: {
          visitorId: link.visitorId,
          visitor: {
            revokedAt: null,
            consentVersion: link.visitor.consentVersion,
            consentedAt: link.visitor.consentedAt,
            contactLinks: {
              some: {
                inquiryId: inquiry.id,
                contactId: inquiry.contactId,
                status: "ACTIVE",
                revokedAt: null,
                inquiry: {
                  ...(actor.role === "BROKER"
                    ? { assignedUserId: actor.id }
                    : {}),
                },
              },
            },
          },
        },
        occurredAt: {
          gte: link.linkedAt,
          lte: now,
        },
      })),
    },
    orderBy: { occurredAt: "desc" },
    take: 200,
    select: {
      type: true,
      occurredAt: true,
    },
  });

  await requireInquiryAccess(
    await requireConciergeActor(),
    inquiryId
  );

  return {
    linked: true,
    events,
  };
}
