import "server-only";

import { prisma } from "@/lib/prisma";

import {
  conciergeInquiryScope,
  conciergeOpportunityScope,
  type ConciergeActor,
} from "@/lib/concierge/access";

import {
  CONCIERGE_CATEGORIES,
} from "@/lib/concierge/config";


import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

export async function getConciergeDashboard(
  actor: ConciergeActor
) {
  return prisma.$transaction(
    async (tx) => {
      const liveActor = await requireConciergeActor(tx);

      if (
        liveActor.id !== actor.id ||
        liveActor.role !== actor.role
      ) {
        throw new ConciergeAccessError(
          "Los permisos comerciales cambiaron.",
          403
        );
      }

      const scope = conciergeInquiryScope(liveActor);
        const opportunityScope =
          conciergeOpportunityScope(liveActor);

        const now = new Date();

        const [
          total,
          newInquiries,
          qualified,
          inProgress,
          unassigned,
          overdue,
          openOpportunities,
          grouped,
          recent,
        ] = await Promise.all([
          tx.conciergeInquiry.count({
            where: scope,
          }),

          tx.conciergeInquiry.count({
            where: {
              AND: [scope, { status: "NEW" }],
            },
          }),

          tx.conciergeInquiry.count({
            where: {
              AND: [scope, { status: "QUALIFIED" }],
            },
          }),

          tx.conciergeInquiry.count({
            where: {
              AND: [scope, { status: "IN_PROGRESS" }],
            },
          }),

          tx.conciergeInquiry.count({
            where: {
              AND: [
                scope,
                { assignedUserId: null },
              ],
            },
          }),

          tx.conciergeInquiry.count({
            where: {
              AND: [
                scope,
                {
                  nextFollowUpAt: { lt: now },
                  status: {
                    notIn: ["CLOSED", "CONVERTED"],
                  },
                },
              ],
            },
          }),

          tx.conciergeOpportunity.count({
            where: {
              AND: [
                opportunityScope,
                {
                  stage: {
                    notIn: ["WON", "LOST"],
                  },
                },
              ],
            },
          }),

          tx.conciergeInquiry.groupBy({
            by: ["category"],
            where: scope,
            _count: {
              _all: true,
            },
          }),

          tx.conciergeInquiry.findMany({
            where: scope,
            orderBy: {
              createdAt: "desc",
            },
            take: 25,
            select: {
              id: true,
              category: true,
              assetTitle: true,
              status: true,
              priority: true,
              intent: true,
              source: true,
              assignedUserId: true,
              nextFollowUpAt: true,
              createdAt: true,
              contact: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          }),
        ]);

        const categories = CONCIERGE_CATEGORIES.map(
          (category) => ({
            category,
            count:
              grouped.find(
                (item) => item.category === category
              )?._count._all ?? 0,
          })
        );

        return {
          metrics: {
            total,
            newInquiries,
            qualified,
            inProgress,
            unassigned,
            overdue,
            openOpportunities,
          },
          categories,
          recent,
        };
    },
    {
      isolationLevel: "RepeatableRead",
      maxWait: 10000,
      timeout: 20000,
    }
  );
}
