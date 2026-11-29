import "server-only";

import { cache } from "react";

import {
  requireModuleActor,
  getModulePermissions,
  ModuleAccessError,
} from "@/lib/modules/access";

export const getBrokerContext = cache(async () => {
  try {
    const actor = await requireModuleActor();

    const permissions =
      await getModulePermissions(actor);

    return {
      actor,
      permissions,
    };
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return null;
    }

    throw error;
  }
});
