import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

import {
  preserveLegacyFollowUp,
  getNextPendingFollowUp,
} from "@/lib/concierge/activities";

import {
  readActivityInput,
  activityError,
} from "@/lib/concierge/activity-http";

import {
  requireConciergeActor,
  requireInquiryAccess,
  validateConciergeAssignee,
  conciergeInquiryScope,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  isInquiryStatus,
  isConciergePriority,
} from "@/lib/concierge/config";

import {
  getConciergeInquiryDetail,
} from "@/lib/concierge/inquiry-detail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ id: string }>;
};

class UpdateError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
  }
}

function reply(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

function handleError(error: unknown) {
  if (
    error instanceof ConciergeAccessError ||
    error instanceof UpdateError
  ) {
    return reply(
      {
        ok: false,
        message: error.message,
      },
      error.status
    );
  }

  return activityError(error);
}

export async function GET(
  request: Request,
  context: Context
) {
  void request;
  try {
    const actor = await requireConciergeActor();
    const { id } = await context.params;

    const detail =
      await getConciergeInquiryDetail(actor, id);

    return reply({
      ok: true,
      ...detail,
    });

  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: Request,
  context: Context
) {
  try {
    await requireConciergeActor();
    const { id } = await context.params;

    const origin = request.headers.get("origin");

    const allowedOrigins = new Set([
      "https://privateestatesmexico.com",
      "https://www.privateestatesmexico.com",
    ]);

    if (process.env.NODE_ENV === "development") {
      allowedOrigins.add("http://localhost:3000");
      allowedOrigins.add("http://127.0.0.1:3000");
    }

    if (!origin || !allowedOrigins.has(origin)) {
      throw new UpdateError("Origen no permitido.", 403);
    }

    const body: unknown = await readActivityInput(request);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new UpdateError("Solicitud invalida.");
    }

    const input = body as Record<string, unknown>;

    const allowedKeys = new Set([
      "status",
      "priority",
      "assignedUserId",
      "nextFollowUpAt",
      "updatedAt",
    ]);

    if (
      Object.keys(input).some(
        (key) => !allowedKeys.has(key)
      )
    ) {
      throw new UpdateError(
        "Campo de actualizacion no permitido."
      );
    }

    if (
      typeof input.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(input.updatedAt))
    ) {
      throw new UpdateError(
        "Version de expediente requerida."
      );
    }

    const expectedVersion = input.updatedAt;

    const result = await prisma.$transaction(
      async (tx) => {
        const liveActor =
          await requireConciergeActor(tx);

        const inquiry =
          await requireInquiryAccess(
            liveActor,
            id,
            tx
          );

        if (
          inquiry.updatedAt.toISOString() !==
          expectedVersion
        ) {
          throw new UpdateError(
            "El expediente cambio. Recarga antes de guardar.",
            409
          );
        }

        const data: {
          status?: string;
          priority?: string;
          assignedUserId?: string | null;
          nextFollowUpAt?: Date | null;
        } = {};

        let requestedFollowUp: Date | null | undefined;

        const changes: Array<{
          type: string;
          subject: string;
          body: string;
        }> = [];

        if (input.status !== undefined) {
          if (!isInquiryStatus(input.status)) {
            throw new UpdateError("Estado no permitido.");
          }

          if (input.status !== inquiry.status) {
            data.status = input.status;

            changes.push({
              type: "STATUS_CHANGE",
              subject: "Estado actualizado",
              body:
                inquiry.status + " -> " + input.status,
            });
          }
        }

        if (input.priority !== undefined) {
          if (!isConciergePriority(input.priority)) {
            throw new UpdateError(
              "Prioridad no permitida."
            );
          }

          if (input.priority !== inquiry.priority) {
            data.priority = input.priority;

            changes.push({
              type: "NOTE",
              subject: "Prioridad actualizada",
              body:
                inquiry.priority + " -> " +
                input.priority,
            });
          }
        }

        if (input.assignedUserId !== undefined) {
          if (
            input.assignedUserId !== null &&
            typeof input.assignedUserId !== "string"
          ) {
            throw new UpdateError(
              "Responsable invalido."
            );
          }

          const assignee =
            await validateConciergeAssignee(
              liveActor,
              input.assignedUserId,
              inquiry.category,
              tx
            );

          if (assignee !== inquiry.assignedUserId) {
            data.assignedUserId = assignee;

            changes.push({
              type: "ASSIGNMENT",
              subject: "Responsable actualizado",
              body: assignee
                ? "Solicitud reasignada."
                : "Solicitud sin responsable.",
            });
          }
        }

        if (input.nextFollowUpAt !== undefined) {
          if (
            input.nextFollowUpAt !== null &&
            (
              typeof input.nextFollowUpAt !== "string" ||
              !Number.isFinite(
                Date.parse(input.nextFollowUpAt)
              )
            )
          ) {
            throw new UpdateError(
              "Fecha de seguimiento invalida."
            );
          }

          const nextDate =
            typeof input.nextFollowUpAt === "string"
              ? new Date(input.nextFollowUpAt)
              : null;

          if (
            nextDate?.getTime() !==
            inquiry.nextFollowUpAt?.getTime()
          ) {
            requestedFollowUp = nextDate;

            changes.push({
              type: "NOTE",
              subject: "Seguimiento manual actualizado",
              body: nextDate
                ? nextDate.toISOString()
                : "Seguimiento retirado.",
            });
          }
        }

        if (changes.length === 0) {
          return {
            changed: false,
            updatedAt: inquiry.updatedAt,
          };
        }

        const updated =
          await tx.conciergeInquiry.updateMany({
            where: {
              AND: [
                {
                  id,
                  updatedAt: inquiry.updatedAt,
                },
                conciergeInquiryScope(liveActor),
              ],
            },
            data: {
              ...data,
              updatedAt: new Date(
                Math.max(
                  Date.now(),
                  inquiry.updatedAt.getTime() + 1
                )
              ),
            },
          });

        if (updated.count !== 1) {
          throw new UpdateError(
            "El expediente fue modificado.",
            409
          );
        }

        if (requestedFollowUp !== undefined) {
          await preserveLegacyFollowUp(
            tx,
            id,
            inquiry.nextFollowUpAt,
            liveActor.id
          );

          const now = new Date();

          await tx.conciergeActivity.updateMany({
            where: {
              inquiryId: id,
              type: "FOLLOW_UP",
              subject: "Seguimiento manual",
              completedAt: null,
            },
            data: {
              completedAt: now,
              subject: "Seguimiento manual sustituido",
            },
          });

          if (requestedFollowUp) {
            await tx.conciergeActivity.create({
              data: {
                inquiryId: id,
                type: "FOLLOW_UP",
                subject: "Seguimiento manual",
                scheduledAt: requestedFollowUp,
                createdByUserId: liveActor.id,
              },
            });
          }

          const nextFollowUpAt =
            await getNextPendingFollowUp(tx, id);

          await tx.conciergeInquiry.update({
            where: { id },
            data: { nextFollowUpAt },
          });
        }

        if (data.assignedUserId !== undefined) {
          await tx.conciergeOpportunity.updateMany({
            where: {
              inquiryId: id,
            },
            data: {
              assignedUserId: data.assignedUserId,
            },
          });
        }

        await tx.conciergeActivity.createMany({
          data: changes.map((change) => ({
            inquiryId: id,
            createdByUserId: liveActor.id,
            ...change,
          })),
        });

        const current =
          await tx.conciergeInquiry.findUniqueOrThrow({
            where: { id },
            select: { updatedAt: true },
          });

        return {
          changed: true,
          updatedAt: current.updatedAt,
        };
      }, { isolationLevel: "Serializable" }
    );

    return reply({
      ok: true,
      ...result,
      message: "Expediente guardado correctamente.",
    });

  } catch (error) {
    return handleError(error);
  }
}
