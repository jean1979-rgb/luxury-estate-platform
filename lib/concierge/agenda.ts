import "server-only";

import { prisma } from "@/lib/prisma";

import {
  conciergeActivityScope,
  conciergeInquiryScope,
  type ConciergeActor,
} from "@/lib/concierge/access";

export async function getConciergeAgenda(
  actor: ConciergeActor
) {
  const now = new Date();

  const scheduledActivities =
    await prisma.conciergeActivity.findMany({
      where: {
        AND: [
          conciergeActivityScope(actor),
          {
            scheduledAt: { not: null },
            completedAt: null,
            inquiry: {
              status: {
                notIn: ["CLOSED", "CONVERTED"],
              },
            },
          },
        ],
      },
      orderBy: [
        { scheduledAt: "asc" },
        { id: "asc" },
      ],
      take: 200,
      select: {
        id: true,
        type: true,
        subject: true,
        body: true,
        scheduledAt: true,
        inquiry: {
          select: {
            id: true,
            category: true,
            assetTitle: true,
            priority: true,
            contact: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

  const legacyCandidates =
    await prisma.conciergeInquiry.findMany({
      where: {
        AND: [
          conciergeInquiryScope(actor),
          {
            nextFollowUpAt: { not: null },
            status: {
              notIn: ["CLOSED", "CONVERTED"],
            },
          },
        ],
      },
      orderBy: [
        { nextFollowUpAt: "asc" },
        { id: "asc" },
      ],
      take: 200,
      select: {
        id: true,
        category: true,
        assetTitle: true,
        priority: true,
        nextFollowUpAt: true,
        contact: {
          select: { fullName: true },
        },
        activities: {
          where: {
            scheduledAt: { not: null },
            completedAt: null,
          },
          orderBy: [
            { scheduledAt: "asc" },
            { id: "asc" },
          ],
          take: 1,
          select: { scheduledAt: true },
        },
      },
    });

  const legacyActivities = legacyCandidates
    .filter(item =>
      item.nextFollowUpAt &&
      item.nextFollowUpAt.getTime() !==
        item.activities[0]?.scheduledAt?.getTime()
    )
    .map(item => ({
      id: "legacy-" + item.id,
      type: "FOLLOW_UP",
      subject: "Seguimiento manual anterior",
      body: "Abre el expediente para gestionar este seguimiento.",
      scheduledAt: item.nextFollowUpAt,
      inquiry: {
        id: item.id,
        category: item.category,
        assetTitle: item.assetTitle,
        priority: item.priority,
        contact: item.contact,
      },
      isLegacy: true,
    }));

  const activities = [
    ...scheduledActivities.map(item => ({
      ...item,
      isLegacy: false,
    })),
    ...legacyActivities,
  ].sort((a, b) =>
    (a.scheduledAt?.getTime() ?? Infinity) -
      (b.scheduledAt?.getTime() ?? Infinity) ||
    a.id.localeCompare(b.id)
  ).slice(0, 200);

  const overdue = activities.filter(
    (item) =>
      item.scheduledAt &&
      item.scheduledAt.getTime() < now.getTime()
  );

  const upcoming = activities.filter(
    (item) =>
      item.scheduledAt &&
      item.scheduledAt.getTime() >= now.getTime()
  );

  return {
    overdue,
    upcoming,
    totalDisplayed: activities.length,
  };
}
