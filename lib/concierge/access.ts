import "server-only";

import type { Prisma } from "@prisma/client";
import {
  requireModuleActor,
  getModulePermissions,
  ModuleAccessError,
} from "@/lib/modules/access";

import {
  MODULE_CATEGORIES,
  isModuleCategory,
} from "@/lib/modules/config";
import { prisma } from "@/lib/prisma";

export class ConciergeAccessError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403 | 404
  ) {
    super(message);
    this.name = "ConciergeAccessError";
  }
}

export type ConciergeActor = {
  id: string;
  role: "ADMIN" | "BROKER";
  status: "ACTIVE";
  authorizedCategories: readonly (
    typeof MODULE_CATEGORIES[number]
  )[];
};

export async function requireConciergeActor(
  db: Prisma.TransactionClient = prisma
): Promise<ConciergeActor> {
  try {
    const actor = await requireModuleActor(db);
    const permissions = await getModulePermissions(
      actor,
      db
    );

    return {
      ...actor,
      authorizedCategories: permissions.map(
        permission => permission.category
      ),
    };
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      throw new ConciergeAccessError(
        error.status === 401
          ? "Sesion requerida."
          : "Acceso comercial restringido.",
        error.status === 401 ? 401 : 403
      );
    }

    throw error;
  }
}

export async function requireConciergeAdmin(
  db: Prisma.TransactionClient = prisma
): Promise<ConciergeActor> {
  const actor = await requireConciergeActor(db);

  if (actor.role !== "ADMIN") {
    throw new ConciergeAccessError(
      "Permisos administrativos requeridos.",
      403
    );
  }

  return actor;
}

export function conciergeInquiryScope(
  actor: ConciergeActor
): Prisma.ConciergeInquiryWhereInput {
  if (actor.role === "ADMIN") {
    return {};
  }

  return {
    assignedUserId: actor.id,
    category: {
      in: MODULE_CATEGORIES.filter(category =>
        actor.authorizedCategories?.includes(category)
      ),
    },
  };
}

export function conciergeContactScope(
  actor: ConciergeActor
): Prisma.ConciergeContactWhereInput {
  if (actor.role === "ADMIN") {
    return {};
  }

  return {
    inquiries: {
      some: conciergeInquiryScope(actor),
    },
  };
}

export function conciergeActivityScope(
  actor: ConciergeActor
): Prisma.ConciergeActivityWhereInput {
  return {
    inquiry: conciergeInquiryScope(actor),
  };
}

export function conciergeOpportunityScope(
  actor: ConciergeActor
): Prisma.ConciergeOpportunityWhereInput {
  return {
    inquiry: conciergeInquiryScope(actor),
  };
}

export async function requireInquiryAccess(
  actor: ConciergeActor,
  inquiryId: string,
  db: Prisma.TransactionClient = prisma
) {
  const inquiry = await db.conciergeInquiry.findFirst({
    where: {
      AND: [
        { id: inquiryId },
        conciergeInquiryScope(actor),
      ],
    },
  });

  if (!inquiry) {
    throw new ConciergeAccessError(
      "Solicitud comercial no encontrada.",
      404
    );
  }

  return inquiry;
}

export async function requireContactAccess(
  actor: ConciergeActor,
  contactId: string,
  db: Prisma.TransactionClient = prisma
) {
  const contact = await db.conciergeContact.findFirst({
    where: {
      AND: [
        { id: contactId },
        conciergeContactScope(actor),
      ],
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      country: true,
      preferredLanguage: true,
      preferredChannel: true,
    },
  });

  if (!contact) {
    throw new ConciergeAccessError(
      "Contacto no encontrado.",
      404
    );
  }

  return contact;
}

export async function requireActivityAccess(
  actor: ConciergeActor,
  activityId: string,
  db: Prisma.TransactionClient = prisma
) {
  const activity = await db.conciergeActivity.findFirst({
    where: {
      AND: [
        { id: activityId },
        conciergeActivityScope(actor),
      ],
    },
  });

  if (!activity) {
    throw new ConciergeAccessError(
      "Actividad no encontrada.",
      404
    );
  }

  return activity;
}

export async function requireOpportunityAccess(
  actor: ConciergeActor,
  opportunityId: string,
  db: Prisma.TransactionClient = prisma
) {
  const opportunity =
    await db.conciergeOpportunity.findFirst({
      where: {
        AND: [
          { id: opportunityId },
          conciergeOpportunityScope(actor),
        ],
      },
    });

  if (!opportunity) {
    throw new ConciergeAccessError(
      "Oportunidad no encontrada.",
      404
    );
  }

  return opportunity;
}

export function conciergeAssigneeScope(
  category: string
): Prisma.UserWhereInput {
  if (!isModuleCategory(category)) {
    return {
      id: { in: [] },
    };
  }

  return {
    status: "ACTIVE",
    OR: [
      {
        role: "ADMIN",
      },
      {
        role: "BROKER",
        moduleAccesses: {
          some: {
            category,
            status: "ACTIVE",
          },
        },
      },
    ],
  };
}

export async function resolveEligibleConciergeAssignee(
  assignedUserId: string | null,
  category: string,
  db: Prisma.TransactionClient = prisma
): Promise<string | null> {
  if (!assignedUserId) return null;

  const user = await db.user.findFirst({
    where: {
      AND: [
        { id: assignedUserId },
        conciergeAssigneeScope(category),
      ],
    },
    select: {
      id: true,
    },
  });

  return user?.id ?? null;
}

export async function validateConciergeAssignee(
  actor: ConciergeActor,
  assignedUserId: string | null,
  category: string,
  db: Prisma.TransactionClient = prisma
): Promise<string | null> {
  if (actor.role !== "ADMIN") {
    throw new ConciergeAccessError(
      "Solo administracion puede reasignar solicitudes.",
      403
    );
  }

  if (assignedUserId === null) {
    return null;
  }

  const eligibleId =
    await resolveEligibleConciergeAssignee(
      assignedUserId,
      category,
      db
    );

  if (!eligibleId) {
    throw new ConciergeAccessError(
      "Responsable no disponible o sin autorizacion para esta categoria.",
      404
    );
  }

  return eligibleId;
}
