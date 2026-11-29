import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireConciergeActor,
  requireInquiryAccess,
  requireOpportunityAccess,
  conciergeInquiryScope,
  conciergeOpportunityScope,
  type ConciergeActor,
} from "@/lib/concierge/access";

import {
  OPPORTUNITY_STAGES,
  isOpportunityStage,
} from "@/lib/concierge/config";

import {
  ConciergeActivityError,
} from "@/lib/concierge/activities";

function fail(message: string, status = 400): never {
  throw new ConciergeActivityError(message, status);
}

function optionalText(
  value: unknown,
  max: number
): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    fail("Formato de texto invalido.");
  }

  const result = value.trim();

  if (result.length > max) {
    fail("Longitud de texto no permitida.");
  }

  return result || null;
}

function normalize(input: Record<string, unknown>) {
  const allowed = new Set([
    "title",
    "stage",
    "estimatedValue",
    "currency",
    "probability",
    "expectedCloseAt",
    "notes",
    "lostReason",
    "updatedAt",
  ]);

  if (
    Object.keys(input).some(
      (key) => !allowed.has(key)
    )
  ) {
    fail("Campo no permitido.");
  }

  const title = optionalText(input.title, 200);

  if (!title) {
    fail("El titulo es obligatorio.");
  }

  const stage = input.stage;

  if (!isOpportunityStage(stage)) {
    fail("Etapa comercial invalida.");
  }

  const currency = input.currency;

  if (
    typeof currency !== "string" ||
    !["MXN", "USD", "EUR", "GBP"].includes(currency)
  ) {
    fail("Moneda no permitida.");
  }

  let estimatedValue: string | null = null;

  if (
    input.estimatedValue !== null &&
    input.estimatedValue !== undefined &&
    input.estimatedValue !== ""
  ) {
    if (
      typeof input.estimatedValue !== "string" ||
      !/^\d{1,18}(\.\d{1,2})?$/.test(
        input.estimatedValue
      )
    ) {
      fail("Valor economico invalido.");
    }

    estimatedValue = input.estimatedValue;
  }

  const rawProbability = input.probability;

  if (
    typeof rawProbability !== "number" ||
    !Number.isInteger(rawProbability) ||
    rawProbability < 0 ||
    rawProbability > 100
  ) {
    fail("Probabilidad invalida.");
  }

  const probability: number =
    stage === "WON"
      ? 100
      : stage === "LOST"
        ? 0
        : rawProbability;

  let expectedCloseAt: Date | null = null;

  if (
    input.expectedCloseAt !== null &&
    input.expectedCloseAt !== undefined &&
    input.expectedCloseAt !== ""
  ) {
    if (
      typeof input.expectedCloseAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(
        input.expectedCloseAt
      )
    ) {
      fail("Fecha de cierre invalida.");
    }

    expectedCloseAt = new Date(
      input.expectedCloseAt + "T12:00:00.000Z"
    );

    if (
      !Number.isFinite(expectedCloseAt.getTime()) ||
      expectedCloseAt.toISOString().slice(0, 10) !==
        input.expectedCloseAt
    ) {
      fail("Fecha de cierre invalida.");
    }
  }

  const notes = optionalText(input.notes, 5000);

  const lostReason =
    stage === "LOST"
      ? optionalText(input.lostReason, 1000)
      : null;

  if (stage === "LOST" && !lostReason) {
    fail("Indica el motivo de perdida.");
  }

  return {
    title,
    stage,
    currency,
    estimatedValue,
    probability,
    expectedCloseAt,
    notes,
    lostReason,
  };
}

export async function createConciergeOpportunity(
  inquiryId: string,
  input: Record<string, unknown>
) {
  const data = normalize(input);

  return prisma.$transaction(async (tx) => {
    const actor = await requireConciergeActor(tx);

    const inquiry = await requireInquiryAccess(
      actor,
      inquiryId,
      tx
    );

    const now = new Date();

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
        },
      });

    if (locked.count !== 1) {
      fail(
        "El expediente cambio. Recarga la pagina.",
        409
      );
    }

    const opportunity =
      await tx.conciergeOpportunity.create({
        data: {
          ...data,
          inquiryId,
          assignedUserId: inquiry.assignedUserId,
          closedAt:
            data.stage === "WON" ||
            data.stage === "LOST"
              ? now
              : null,
        },
      });

    await tx.conciergeActivity.create({
      data: {
        inquiryId,
        type: "NOTE",
        subject: "Oportunidad comercial creada",
        body: data.title + " | " + data.stage,
        createdByUserId: actor.id,
        completedAt: now,
      },
    });

    return opportunity;
  }, { isolationLevel: "Serializable" });
}

export async function updateConciergeOpportunity(
  opportunityId: string,
  input: Record<string, unknown>
) {
  const data = normalize(input);

  if (
    typeof input.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(input.updatedAt))
  ) {
    fail("Version de oportunidad requerida.");
  }

  const expectedVersion = input.updatedAt;

  return prisma.$transaction(async (tx) => {
    const actor = await requireConciergeActor(tx);

    const current =
      await requireOpportunityAccess(
        actor,
        opportunityId,
        tx
      );

    if (
      current.updatedAt.toISOString() !==
      expectedVersion
    ) {
      fail(
        "La oportunidad cambio. Recarga la pagina.",
        409
      );
    }

    const inquiry =
      await requireInquiryAccess(
        actor,
        current.inquiryId,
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
        },
      });

    if (locked.count !== 1) {
      fail(
        "El expediente cambio. Recarga la pagina.",
        409
      );
    }

    const terminal =
      data.stage === "WON" ||
      data.stage === "LOST";

    const closedAt = terminal
      ? current.stage === data.stage
        ? current.closedAt ?? now
        : now
      : null;

    const updated =
      await tx.conciergeOpportunity.updateMany({
        where: {
          AND: [
            {
              id: opportunityId,
              updatedAt: current.updatedAt,
            },
            conciergeOpportunityScope(actor),
          ],
        },
        data: {
          ...data,
          assignedUserId: inquiry.assignedUserId,
          closedAt,
          updatedAt: new Date(
            Math.max(
              now.getTime(),
              current.updatedAt.getTime() + 1
            )
          ),
        },
      });

    if (updated.count !== 1) {
      fail("La oportunidad fue modificada.", 409);
    }

    await tx.conciergeActivity.create({
      data: {
        inquiryId: inquiry.id,
        type: "NOTE",
        subject:
          current.stage !== data.stage
            ? "Etapa comercial actualizada"
            : "Oportunidad actualizada",
        body:
          data.title +
          " | " +
          current.stage +
          " -> " +
          data.stage,
        createdByUserId: actor.id,
        completedAt: now,
      },
    });

    return tx.conciergeOpportunity.findUniqueOrThrow({
      where: {
        id: opportunityId,
      },
    });
  }, { isolationLevel: "Serializable" });
}

export async function getConciergePipeline(
  actor: ConciergeActor
) {
  return prisma.$transaction(
    async (tx) => {
      const liveActor = await requireConciergeActor(tx);

      if (
        liveActor.id !== actor.id ||
        liveActor.role !== actor.role
      ) {
        fail("Los permisos comerciales cambiaron.", 403);
      }

      const scope = conciergeOpportunityScope(liveActor);

      const [counts, totals] = await Promise.all([
        tx.conciergeOpportunity.groupBy({
          by: ["stage"],
          where: scope,
          _count: { _all: true },
        }),

        tx.conciergeOpportunity.groupBy({
          by: ["currency", "stage"],
          where: scope,
          _sum: { estimatedValue: true },
          _count: { _all: true },
        }),
      ]);

      const stages = await Promise.all(
        OPPORTUNITY_STAGES.map(async stage => ({
          stage,
          count:
            counts.find(
              item => item.stage === stage
            )?._count._all ?? 0,
          opportunities:
            await tx.conciergeOpportunity.findMany({
              where: {
                AND: [scope, { stage }],
              },
              orderBy: [
                { updatedAt: "desc" },
                { id: "desc" },
              ],
              take: 50,
              select: {
                id: true,
                title: true,
                stage: true,
                currency: true,
                estimatedValue: true,
                probability: true,
                expectedCloseAt: true,
                updatedAt: true,
                inquiry: {
                  select: {
                    id: true,
                    category: true,
                    assetTitle: true,
                    contact: {
                      select: { fullName: true },
                    },
                  },
                },
              },
            }),
        }))
      );

      const total = counts.reduce(
        (sum, item) => sum + item._count._all,
        0
      );

      const displayed = stages.reduce(
        (sum, item) =>
          sum + item.opportunities.length,
        0
      );

      const unknownStageCount = counts
        .filter(item => !isOpportunityStage(item.stage))
        .reduce(
          (sum, item) => sum + item._count._all,
          0
        );

      return {
        stages,
        totals,
        total,
        displayed,
        unknownStageCount,
      };
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}
