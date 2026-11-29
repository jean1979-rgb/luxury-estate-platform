import {
  MODULE_CATEGORIES,
  MODULE_LABELS,
  type ModuleCategory,
} from "@/lib/modules/config";

import {
  listingCategoryPath,
} from "@/lib/listings/category-routes";

export function brokerModulePath(
  category: ModuleCategory
): string {
  return category === "REAL_ESTATE"
    ? "/broker/properties"
    : listingCategoryPath(category, "broker");
}

export function getBrokerNavigation(
  authorized: readonly ModuleCategory[]
) {
  const allowed = new Set(authorized);

  return MODULE_CATEGORIES
    .filter(category => allowed.has(category))
    .map(category => ({
      category,
      label: MODULE_LABELS[category],
      href: brokerModulePath(category),
    }));
}
