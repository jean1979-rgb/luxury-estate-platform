import {
  LISTING_CATEGORIES,
} from "@/lib/listings/categories";

export const MODULE_CATEGORIES = [
  "REAL_ESTATE",
  ...LISTING_CATEGORIES,
] as const;

export type ModuleCategory =
  (typeof MODULE_CATEGORIES)[number];

export const MODULE_LABELS: Record<ModuleCategory, string> = {
  REAL_ESTATE: "Real Estate",
  YACHTS: "Yachts",
  AVIATION: "Aviation",
  AUTOMOBILES: "Automobiles",
  MOTORCYCLES: "Motorcycles",
  WATCHES: "Watches",
  ART_ANTIQUES: "Art & Antiques",
};

export const MODULE_ACCESS_STATUSES = [
  "PENDING",
  "ACTIVE",
  "REJECTED",
  "SUSPENDED",
  "REVOKED",
] as const;

export type ModuleAccessStatus =
  (typeof MODULE_ACCESS_STATUSES)[number];

export const MODULE_STATUS_LABELS: Record<
  ModuleAccessStatus,
  string
> = {
  PENDING: "Pendiente",
  ACTIVE: "Autorizado",
  REJECTED: "Rechazado",
  SUSPENDED: "Suspendido",
  REVOKED: "Revocado",
};

export function isModuleCategory(
  value: unknown
): value is ModuleCategory {
  return MODULE_CATEGORIES.some(
    category => category === value
  );
}

export function isModuleAccessStatus(
  value: unknown
): value is ModuleAccessStatus {
  return MODULE_ACCESS_STATUSES.some(
    status => status === value
  );
}
