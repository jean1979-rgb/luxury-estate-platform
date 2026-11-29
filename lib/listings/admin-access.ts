import "server-only";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ListingCategory } from "@/lib/listings/categories";
import { listingCategoryPath } from "@/lib/listings/category-routes";

import {
  hasModuleAccess,
  isModuleEnforcementEnabled,
  ModuleAccessError,
} from "@/lib/modules/access";

export async function requireListingActor(
  role: "ADMIN" | "BROKER",
  category: ListingCategory
) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/broker/login");
  }

  const user = await prisma.user.findUnique({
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
    !["ADMIN", "BROKER"].includes(user.role)
  ) {
    redirect("/broker/login");
  }

  if (user.role !== role) {
    redirect(
      listingCategoryPath(
        category,
        user.role === "ADMIN" ? "admin" : "broker"
      )
    );
  }

  if (
    user.role === "BROKER" &&
    isModuleEnforcementEnabled()
  ) {
    let allowed = false;

    try {
      allowed = await hasModuleAccess(
        {
          id: user.id,
          role: "BROKER",
          status: "ACTIVE",
        },
        category
      );
    } catch (error) {
      if (!(error instanceof ModuleAccessError)) {
        throw error;
      }
    }

    if (!allowed) {
      redirect("/broker");
    }
  }

  return user;
}
