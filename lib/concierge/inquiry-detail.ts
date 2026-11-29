import "server-only";

import { prisma } from "@/lib/prisma";

import {
  conciergeInquiryScope,
  conciergeAssigneeScope,
  ConciergeAccessError,
  type ConciergeActor,
} from "@/lib/concierge/access";

export async function getConciergeInquiryDetail(
  actor: ConciergeActor,
  id: string
) {
  const inquiry = await prisma.conciergeInquiry.findFirst({
    where: {
      AND: [
        { id },
        conciergeInquiryScope(actor),
      ],
    },
    include: {
      contact: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          country: true,
          preferredLanguage: true,
          preferredChannel: true,
        },
      },
      opportunities: {
        orderBy: {
          updatedAt: "desc",
        },
        take: 100,
      },
      activities: {
        orderBy: {
          createdAt: "desc",
        },
        take: 100,
      },
    },
  });

  if (!inquiry) {
    throw new ConciergeAccessError(
      "Solicitud comercial no encontrada.",
      404
    );
  }

  const assignees =
    actor.role === "ADMIN"
      ? await prisma.user.findMany({
          where: conciergeAssigneeScope(
            inquiry.category
          ),
          select: {
            id: true,
            email: true,
            role: true,
          },
          orderBy: {
            email: "asc",
          },
        })
      : [];

  return {
    inquiry,
    assignees,
  };
}
