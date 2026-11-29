import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

import {
  requireConciergeActor,
  requireInquiryAccess,
  conciergeInquiryScope,
  conciergeActivityScope,
} from "@/lib/concierge/access";

export const MANUAL_ACTIVITY_TYPES = [
  "NOTE",
  "CALL",
  "WHATSAPP",
  "EMAIL",
  "MEETING",
  "FOLLOW_UP",
] as const;

export class ConciergeActivityError extends Error {
  constructor(
    message: string,
    public readonly status = 400
  ) {
    super(message);
    this.name = "ConciergeActivityError";
  }
}

function textValue(
  value: unknown,
  max: number
): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ConciergeActivityError(
      "Formato de texto invalido."
    );
  }

  const text = value.trim();

  if (text.length > max) {
    throw new ConciergeActivityError(
      "Longitud de texto no permitida."
    );
  }

  return text || null;
}

function isContactActivity(type: string) {
  return [
    "CALL",
    "WHATSAPP",
    "EMAIL",
    "MEETING",
  ].includes(type);
}

export async function preserveLegacyFollowUp(
  tx: Prisma.TransactionClient,
  inquiryId: string,
  date: Date | null,
  actorId: string
) {
  if (!date) return;

  const existing = await tx.conciergeActivity.findFirst({
    where: {
      inquiryId,
      scheduledAt: date,
      completedAt: null,
    },
    select: { id: true },
  });

  if (existing) return;

  await tx.conciergeActivity.create({
    data: {
      inquiryId,
      type: "FOLLOW_UP",
      subject: "Seguimiento manual",
      scheduledAt: date,
      createdByUserId: actorId,
    },
  });
}

export async function getNextPendingFollowUp(
  tx: Prisma.TransactionClient,
  inquiryId: string
): Promise<Date | null> {
  const next = await tx.conciergeActivity.findFirst({
    where: {
      inquiryId,
      scheduledAt: { not: null },
      completedAt: null,
    },
    orderBy: [
      { scheduledAt: "asc" },
      { id: "asc" },
    ],
    select: { scheduledAt: true },
  });

  return next?.scheduledAt ?? null;
}

export async function createConciergeActivity(
  inquiryId: string,
  input: Record<string, unknown>
) {
  const type = MANUAL_ACTIVITY_TYPES.find(
    (item) => item === input.type
  );

  if (!type) {
    throw new ConciergeActivityError(
      "Tipo de actividad no permitido."
    );
  }

  const subject = textValue(input.subject, 160);
  const body = textValue(input.body, 5000);

  if (!subject) {
    throw new ConciergeActivityError(
      "El asunto es obligatorio."
    );
  }

  let scheduledAt: Date | null = null;

  if (
    input.scheduledAt !== undefined &&
    input.scheduledAt !== null
  ) {
    if (
      typeof input.scheduledAt !== "string" ||
      !Number.isFinite(Date.parse(input.scheduledAt))
    ) {
      throw new ConciergeActivityError(
        "Fecha de actividad invalida."
      );
    }

    scheduledAt = new Date(input.scheduledAt);
  }

  if (type === "FOLLOW_UP" && !scheduledAt) {
    throw new ConciergeActivityError(
      "Indica la fecha del seguimiento."
    );
  }

  if (type === "NOTE" && scheduledAt) {
    throw new ConciergeActivityError(
      "Las notas no requieren programacion."
    );
  }

  return prisma.$transaction(async (tx) => {
    const actor = await requireConciergeActor(tx);

    const inquiry = await requireInquiryAccess(
      actor,
      inquiryId,
      tx
    );

    const now = new Date();

    const completedAt =
      scheduledAt ? null : now;

    const locked =
      await tx.conciergeInquiry.updateMany({
        where: {
          AND: [
            {
              id: inquiryId,
              updatedAt: inquiry.updatedAt,
            },
            conciergeInquiryScope(actor),
          ],
        },
        data: {
          updatedAt: new Date(
            Math.max(
              now.getTime(),
              inquiry.updatedAt.getTime() + 1
            )
          ),
          ...(completedAt && isContactActivity(type)
            ? { lastContactAt: now }
            : {}),
        },
      });

    if (locked.count !== 1) {
      throw new ConciergeActivityError(
        "El expediente cambio. Recarga la pagina.",
        409
      );
    }

    await preserveLegacyFollowUp(
      tx,
      inquiryId,
      inquiry.nextFollowUpAt,
      actor.id
    );

    const activity =
      await tx.conciergeActivity.create({
        data: {
          inquiryId,
          type,
          subject,
          body,
          scheduledAt,
          completedAt,
          createdByUserId: actor.id,
        },
      });

    const nextFollowUpAt =
      await getNextPendingFollowUp(tx, inquiryId);

    await tx.conciergeInquiry.update({
      where: { id: inquiryId },
      data: { nextFollowUpAt },
    });

    return activity;
  }, { isolationLevel: "Serializable" });
}

export async function completeConciergeActivity(
  activityId: string
) {
  return prisma.$transaction(async (tx) => {
    const actor = await requireConciergeActor(tx);

    const activity =
      await tx.conciergeActivity.findFirst({
        where: {
          AND: [
            { id: activityId },
            conciergeActivityScope(actor),
          ],
        },
      });

    if (!activity) {
      throw new ConciergeActivityError(
        "Actividad no encontrada.",
        404
      );
    }

    if (!activity.scheduledAt) {
      throw new ConciergeActivityError(
        "La actividad no es una tarea programada."
      );
    }

    if (activity.completedAt) {
      return activity;
    }

    const inquiry = await requireInquiryAccess(
      actor,
      activity.inquiryId,
      tx
    );

    const now = new Date();

    const locked =
      await tx.conciergeInquiry.updateMany({
        where: {
          AND: [
            {
              id: inquiry.id,
              updatedAt: inquiry.updatedAt,
            },
            conciergeInquiryScope(actor),
          ],
        },
        data: {
          updatedAt: new Date(
            Math.max(
              now.getTime(),
              inquiry.updatedAt.getTime() + 1
            )
          ),
          ...(isContactActivity(activity.type)
            ? { lastContactAt: now }
            : {}),
        },
      });

    if (locked.count !== 1) {
      throw new ConciergeActivityError(
        "El expediente cambio. Recarga la pagina.",
        409
      );
    }

    await preserveLegacyFollowUp(
      tx,
      inquiry.id,
      inquiry.nextFollowUpAt,
      actor.id
    );

    const updated =
      await tx.conciergeActivity.updateMany({
        where: {
          AND: [
            {
              id: activityId,
              completedAt: null,
            },
            conciergeActivityScope(actor),
          ],
        },
        data: {
          completedAt: now,
        },
      });

    if (updated.count !== 1) {
      throw new ConciergeActivityError(
        "La actividad fue modificada.",
        409
      );
    }

    const nextFollowUpAt =
      await getNextPendingFollowUp(tx, inquiry.id);

    await tx.conciergeInquiry.update({
      where: { id: inquiry.id },
      data: { nextFollowUpAt },
    });

    await tx.conciergeActivity.create({
      data: {
        inquiryId: inquiry.id,
        type: "NOTE",
        subject: "Actividad completada",
        body: activity.subject || activity.type,
        createdByUserId: actor.id,
        completedAt: now,
      },
    });

    return tx.conciergeActivity.findUniqueOrThrow({
      where: { id: activityId },
    });
  }, { isolationLevel: "Serializable" });
}
