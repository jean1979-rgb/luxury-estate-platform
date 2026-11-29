import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

import {
  requireConciergeAdmin,
} from "@/lib/concierge/access";

import {
  isConciergeCategory,
} from "@/lib/concierge/config";

import {
  ConciergeListError,
} from "@/lib/concierge/inquiry-list";

export async function getInquiryListOptions(
  category: string = ""
) {
  if (category && !isConciergeCategory(category)) {
    throw new ConciergeListError(
      "Categoria invalida."
    );
  }

  return prisma.$transaction(
    async tx => {
      await requireConciergeAdmin(tx);

      const grouped =
        await tx.conciergeInquiry.groupBy({
          by: ["assignedUserId"],
          where: {
            assignedUserId: {
              not: null,
            },
            ...(category ? { category } : {}),
          },
          _count: {
            _all: true,
          },
        });

      const ids = grouped.flatMap(item =>
        item.assignedUserId
          ? [item.assignedUserId]
          : []
      );

      const users = ids.length
        ? await tx.user.findMany({
            where: {
              id: {
                in: ids,
              },
            },
            select: {
              id: true,
              name: true,
              role: true,
              status: true,
            },
          })
        : [];

      const userMap = new Map(
        users.map(user => [user.id, user])
      );

      const assignees = grouped.flatMap(item => {
        if (!item.assignedUserId) {
          return [];
        }

        const user =
          userMap.get(item.assignedUserId);

        return [{
          id: item.assignedUserId,
          label:
            user?.name?.trim() ||
            (user
              ? "Usuario " + user.id.slice(-8)
              : "Responsable historico " +
                item.assignedUserId.slice(-8)),
          role: user?.role ?? null,
          status: user?.status ?? "UNAVAILABLE",
          count: item._count._all,
        }];
      });

      assignees.sort((a, b) =>
        a.label.localeCompare(b.label, "es") ||
        a.id.localeCompare(b.id)
      );

      return {
        category,
        assignees,
      };
    },
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.RepeatableRead,
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
