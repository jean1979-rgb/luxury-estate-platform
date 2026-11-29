import "server-only";

import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import {
  MODULE_CATEGORIES,
  isModuleCategory,
  type ModuleCategory,
} from "@/lib/modules/config";

export class ModuleAccessError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 401 | 403
  ) {
    super(message);
    this.name = "ModuleAccessError";
  }
}

export type ModuleActor = {
  id: string;
  role: "ADMIN" | "BROKER";
  status: "ACTIVE";
};

export type ModulePermission = {
  category: ModuleCategory;
  canPublish: boolean;
};

export async function requireModuleActor(
  db: Prisma.TransactionClient = prisma
): Promise<ModuleActor> {
  const session = await auth();

  if (!session?.user?.id) {
    throw new ModuleAccessError(
      "Sesion requerida.",
      401
    );
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      status: true,
    },
  });

  if (
    !user ||
    user.status !== "ACTIVE" ||
    (user.role !== "ADMIN" &&
      user.role !== "BROKER")
  ) {
    throw new ModuleAccessError(
      "Cuenta no autorizada.",
      403
    );
  }

  return {
    id: user.id,
    role: user.role,
    status: "ACTIVE",
  };
}

export async function getModulePermissions(
  actor: ModuleActor,
  db: Prisma.TransactionClient = prisma
): Promise<ModulePermission[]> {
  const user = await db.user.findUnique({
    where: { id: actor.id },
    select: {
      role: true,
      status: true,
    },
  });

  if (
    !user ||
    user.status !== "ACTIVE" ||
    user.role !== actor.role
  ) {
    throw new ModuleAccessError(
      "Cuenta no autorizada.",
      403
    );
  }

  if (user.role === "ADMIN") {
    return MODULE_CATEGORIES.map(category => ({
      category,
      canPublish: true,
    }));
  }

  if (user.role !== "BROKER") {
    throw new ModuleAccessError(
      "Rol no autorizado.",
      403
    );
  }

  const records = await db.userModuleAccess.findMany({
    where: {
      userId: actor.id,
      status: "ACTIVE",
    },
    select: {
      category: true,
      canPublish: true,
    },
  });

  const permissions: ModulePermission[] = [];

  for (const record of records) {
    if (isModuleCategory(record.category)) {
      permissions.push({
        category: record.category,
        canPublish: record.canPublish,
      });
    }
  }

  return permissions;
}

export async function requireModuleAccess(
  category: ModuleCategory,
  db: Prisma.TransactionClient = prisma
) {
  if (!isModuleCategory(category)) {
    throw new ModuleAccessError(
      "Modulo no valido.",
      400
    );
  }

  const actor = await requireModuleActor(db);

  const permissions = await getModulePermissions(
    actor,
    db
  );

  const permission = permissions.find(
    item => item.category === category
  );

  if (!permission) {
    throw new ModuleAccessError(
      "Modulo no autorizado.",
      403
    );
  }

  return {
    actor,
    permission,
  };
}

export async function requireModulePublishAccess(
  category: ModuleCategory,
  db: Prisma.TransactionClient = prisma
) {
  const access = await requireModuleAccess(
    category,
    db
  );

  if (!access.permission.canPublish) {
    throw new ModuleAccessError(
      "Publicacion no autorizada.",
      403
    );
  }

  return access;
}

export function isModuleEnforcementEnabled(): boolean {
  return true;
}

export async function hasModuleAccess(
  actor: ModuleActor,
  category: ModuleCategory,
  db: Prisma.TransactionClient = prisma
): Promise<boolean> {
  if (!isModuleCategory(category)) {
    return false;
  }

  const permissions = await getModulePermissions(actor, db);

  return permissions.some(
    permission => permission.category === category
  );
}
