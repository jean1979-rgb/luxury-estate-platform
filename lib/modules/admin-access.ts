import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";
import {
  isModuleCategory,
  isModuleAccessStatus,
  type ModuleCategory,
  type ModuleAccessStatus,
} from "@/lib/modules/config";

export class ModuleAdminError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ModuleAdminError";
  }
}

export const ACCOUNT_STATUSES = [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
  "REJECTED",
  "REVOKED",
] as const;

export type AccountStatus =
  (typeof ACCOUNT_STATUSES)[number];

export function isAccountStatus(
  value: unknown
): value is AccountStatus {
  return ACCOUNT_STATUSES.some(
    status => status === value
  );
}

export function validateModuleReview(input: unknown) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new ModuleAdminError(
      "Solicitud no valida.", 400
    );
  }

  const data = input as Record<string, unknown>;

  const allowed = [
    "category",
    "status",
    "canPublish",
    "reviewMessage",
    "expectedUpdatedAt",
  ];

  if (Object.keys(data).some(
    key => !allowed.includes(key)
  )) {
    throw new ModuleAdminError(
      "Campos no permitidos.", 400
    );
  }

  if (!isModuleCategory(data.category)) {
    throw new ModuleAdminError(
      "Modulo no valido.", 400
    );
  }

  if (!isModuleAccessStatus(data.status)) {
    throw new ModuleAdminError(
      "Estado no valido.", 400
    );
  }

  if (typeof data.canPublish !== "boolean") {
    throw new ModuleAdminError(
      "Permiso de publicacion no valido.", 400
    );
  }

  if (
    data.canPublish &&
    data.status !== "ACTIVE"
  ) {
    throw new ModuleAdminError(
      "Solo un modulo autorizado puede publicar.", 400
    );
  }

  if (
    data.reviewMessage !== undefined &&
    (
      typeof data.reviewMessage !== "string" ||
      data.reviewMessage.length > 1000
    )
  ) {
    throw new ModuleAdminError(
      "Comentario no valido.", 400
    );
  }

  if (
    typeof data.expectedUpdatedAt !== "string" ||
    !Number.isFinite(
      Date.parse(data.expectedUpdatedAt)
    )
  ) {
    throw new ModuleAdminError(
      "Version de registro no valida.", 400
    );
  }

  return {
    category: data.category as ModuleCategory,
    status: data.status as ModuleAccessStatus,
    canPublish: data.canPublish,
    reviewMessage:
      typeof data.reviewMessage === "string"
        ? data.reviewMessage.trim() || null
        : null,
    expectedUpdatedAt:
      new Date(data.expectedUpdatedAt),
  };
}

export async function reviewUserModule(
  userId: string,
  input: unknown
) {
  const data = validateModuleReview(input);

  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== "ADMIN") {
      throw new ModuleAccessError(
        "Acceso administrativo requerido.", 403
      );
    }

    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (!user || user.role !== "BROKER") {
      throw new ModuleAdminError(
        "Cuenta no localizada.", 404
      );
    }

    if (
      data.status === "ACTIVE" &&
      (
        !user.emailVerified ||
        !["PENDING", "ACTIVE"].includes(user.status)
      )
    ) {
      throw new ModuleAdminError(
        "La cuenta no cumple los requisitos de autorizacion.",
        409
      );
    }

    const current =
      await tx.userModuleAccess.findUnique({
        where: {
          userId_category: {
            userId,
            category: data.category,
          },
        },
      });

    if (!current) {
      throw new ModuleAdminError(
        "No existe una solicitud para este modulo.", 404
      );
    }

    if (
      current.updatedAt.getTime() !==
      data.expectedUpdatedAt.getTime()
    ) {
      throw new ModuleAdminError(
        "El registro cambio. Actualiza la pantalla.", 409
      );
    }

    const now = new Date();

    const result =
      await tx.userModuleAccess.updateMany({
        where: {
          id: current.id,
          updatedAt: data.expectedUpdatedAt,
        },
        data: {
          status: data.status,
          canPublish: data.canPublish,
          reviewMessage: data.reviewMessage,
          reviewedById: actor.id,
          reviewedAt: now,
          activatedAt:
            data.status === "ACTIVE"
              ? current.activatedAt ?? now
              : current.activatedAt,
        },
      });

    if (result.count !== 1) {
      throw new ModuleAdminError(
        "Conflicto de actualizacion.", 409
      );
    }

    return tx.userModuleAccess.findUniqueOrThrow({
      where: { id: current.id },
    });
  }, {
    isolationLevel: "Serializable",
    maxWait: 5000,
    timeout: 15000,
  });
}

export async function reviewUserAccount(
  userId: string,
  status: unknown,
  expectedUpdatedAt: unknown
) {
  if (!isAccountStatus(status)) {
    throw new ModuleAdminError(
      "Estado de cuenta no valido.", 400
    );
  }

  if (
    typeof expectedUpdatedAt !== "string" ||
    !Number.isFinite(Date.parse(expectedUpdatedAt))
  ) {
    throw new ModuleAdminError(
      "Version de cuenta no valida.", 400
    );
  }

  const version = new Date(expectedUpdatedAt);

  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);

    if (actor.role !== "ADMIN") {
      throw new ModuleAccessError(
        "Acceso administrativo requerido.", 403
      );
    }

    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
        updatedAt: true,
      },
    });

    if (!user || user.role !== "BROKER") {
      throw new ModuleAdminError(
        "Cuenta no localizada.", 404
      );
    }

    if (
      user.updatedAt.getTime() !== version.getTime()
    ) {
      throw new ModuleAdminError(
        "La cuenta cambio. Actualiza la pantalla.", 409
      );
    }

    if (status === "ACTIVE") {
      if (!user.emailVerified) {
        throw new ModuleAdminError(
          "El correo debe estar verificado.", 409
        );
      }

      const modules =
        await tx.userModuleAccess.findMany({
          where: {
            userId,
            status: "ACTIVE",
          },
          select: { category: true },
        });

      if (!modules.some(
        item => isModuleCategory(item.category)
      )) {
        throw new ModuleAdminError(
          "Autoriza al menos un modulo antes de activar la cuenta.",
          409
        );
      }
    }

    const result = await tx.user.updateMany({
      where: {
        id: userId,
        role: "BROKER",
        updatedAt: version,
      },
      data: { status },
    });

    if (result.count !== 1) {
      throw new ModuleAdminError(
        "Conflicto de actualizacion.", 409
      );
    }

    return tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        role: true,
        status: true,
        updatedAt: true,
      },
    });
  }, {
    isolationLevel: "Serializable",
    maxWait: 5000,
    timeout: 15000,
  });
}
