import "server-only";

import { prisma } from "@/lib/prisma";

import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";

import {
  MODULE_CATEGORIES,
  MODULE_LABELS,
  isModuleCategory,
  isModuleAccessStatus,
} from "@/lib/modules/config";

import {
  validateModuleSelection,
} from "@/lib/modules/selection";

export class ModuleRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ModuleRequestError";
  }
}

export function validateModuleRequest(input: unknown) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new ModuleRequestError(
      "Solicitud no valida.", 400
    );
  }

  const data = input as Record<string, unknown>;

  const allowed = ["modules", "requestMessage"];

  if (
    Object.keys(data).some(
      key => !allowed.includes(key)
    )
  ) {
    throw new ModuleRequestError(
      "La solicitud contiene campos no permitidos.",
      400
    );
  }

  const modules = validateModuleSelection(data.modules);

  if (
    data.requestMessage !== undefined &&
    (
      typeof data.requestMessage !== "string" ||
      data.requestMessage.length > 1000
    )
  ) {
    throw new ModuleRequestError(
      "El mensaje debe tener hasta 1000 caracteres.",
      400
    );
  }

  const requestMessage =
    typeof data.requestMessage === "string"
      ? data.requestMessage.trim() || null
      : null;

  return { modules, requestMessage };
}

export async function getBrokerModuleRequests() {
  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== "BROKER") {
      throw new ModuleAccessError(
        "Acceso exclusivo para brokers.", 403
      );
    }

    const records = await tx.userModuleAccess.findMany({
      where: {
        userId: actor.id,
      },
      select: {
        category: true,
        status: true,
        canPublish: true,
        requestMessage: true,
        reviewMessage: true,
        requestedAt: true,
        reviewedAt: true,
        activatedAt: true,
      },
    });

    return MODULE_CATEGORIES.map(category => {
      const record = records.find(
        item => item.category === category
      );

      return {
        category,
        label: MODULE_LABELS[category],
        status: record
          ? isModuleAccessStatus(record.status)
            ? record.status
            : "UNAVAILABLE"
          : "NOT_REQUESTED",
        canPublish:
          record?.status === "ACTIVE" &&
          record.canPublish === true,
        canRequest: !record,
        requestMessage: record?.requestMessage ?? null,
        reviewMessage: record?.reviewMessage ?? null,
        requestedAt: record?.requestedAt ?? null,
        reviewedAt: record?.reviewedAt ?? null,
        activatedAt: record?.activatedAt ?? null,
      };
    });
  }, {
    isolationLevel: "Serializable",
  });
}

export async function requestAdditionalModules(
  input: unknown
) {
  const data = validateModuleRequest(input);

  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== "BROKER") {
      throw new ModuleAccessError(
        "Acceso exclusivo para brokers.", 403
      );
    }

    const user = await tx.user.findUnique({
      where: {
        id: actor.id,
      },
      select: {
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (
      !user ||
      user.role !== "BROKER" ||
      user.status !== "ACTIVE" ||
      !user.emailVerified
    ) {
      throw new ModuleAccessError(
        "Se requiere una cuenta activa y verificada.",
        403
      );
    }

    const existing = await tx.userModuleAccess.findMany({
      where: {
        userId: actor.id,
        category: {
          in: data.modules,
        },
      },
      select: {
        category: true,
        status: true,
      },
    });

    if (existing.length > 0) {
      const labels = existing
        .filter(item => isModuleCategory(item.category))
        .map(item =>
          isModuleCategory(item.category)
            ? MODULE_LABELS[item.category]
            : item.category
        );

      throw new ModuleRequestError(
        "Ya existen solicitudes o autorizaciones para: " +
        labels.join(", ") +
        ". Consulta su estado antes de continuar.",
        409
      );
    }

    const result = await tx.userModuleAccess.createMany({
      data: data.modules.map(category => ({
        userId: actor.id,
        category,
        status: "PENDING",
        canPublish: false,
        requestMessage: data.requestMessage,
      })),
    });

    if (result.count !== data.modules.length) {
      throw new ModuleRequestError(
        "No se pudieron registrar todos los modulos.",
        409
      );
    }

    return {
      requested: data.modules,
      count: result.count,
      status: "PENDING" as const,
    };
  }, {
    isolationLevel: "Serializable",
    maxWait: 5000,
    timeout: 15000,
  });
}
