import "server-only";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  requireModuleAccess,
  requireModulePublishAccess,
  ModuleAccessError,
  isModuleEnforcementEnabled,
} from "@/lib/modules/access";

export async function requireRealEstateActor() {
  if (isModuleEnforcementEnabled()) {
    const { actor } = await requireModuleAccess("REAL_ESTATE");
    return actor;
  }

  return requireModuleActor();
}

export async function getAuthorizedRealEstateProperty(
  propertyId: string
) {
  const actor = await requireRealEstateActor();

  const property = await prisma.brokerProperty.findFirst({
    where: {
      id: propertyId,
      ...(actor.role === "BROKER"
        ? { ownerBrokerId: actor.id }
        : {}),
    },
    select: {
      id: true,
    },
  });

  return property;
}


export async function requireRealEstatePublishAccess(
  expectedUserId: string,
  db: Prisma.TransactionClient = prisma
) {
  const actor = isModuleEnforcementEnabled()
    ? (await requireModulePublishAccess("REAL_ESTATE", db)).actor
    : await requireModuleActor(db);

  if (actor.id !== expectedUserId) {
    throw new ModuleAccessError(
      "Identidad de publicacion no autorizada.",
      403
    );
  }

  if (actor.role === "ADMIN") {
    return actor;
  }

  const profile = await db.brokerProfile.findUnique({
    where: { userId: actor.id },
    select: {
      approved: true,
      canPublish: true,
    },
  });

  if (!profile?.approved || !profile.canPublish) {
    throw new ModuleAccessError(
      "No tienes autorizacion para publicar propiedades.",
      403
    );
  }

  return actor;
}
