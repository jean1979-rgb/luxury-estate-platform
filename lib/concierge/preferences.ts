import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireConciergeActor,
  requireInquiryAccess,
  conciergeInquiryScope,
} from "@/lib/concierge/access";

export type ConciergePreferences = {
  currency: "MXN" | "USD" | "EUR";
  minPrice: number | null;
  maxPrice: number | null;
  location: string;
  features: string[];
};

export function normalizeConciergePreferences(
  input: unknown,
  category: string
): ConciergePreferences {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Preferencias invalidas.");
  }

  const data = input as Record<string, unknown>;

  const allowed = [
    "currency", "minPrice", "maxPrice", "location", "features"
  ];

  if (Object.keys(data).some(key => !allowed.includes(key))) {
    throw new Error("Campo no autorizado.");
  }

  const currency = data.currency ?? "MXN";

  if (currency !== "MXN" && currency !== "USD" && currency !== "EUR") {
    throw new Error("Moneda invalida.");
  }

  function price(value: unknown): number | null {
    if (value === null || value === undefined) return null;

    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value <= 0 ||
      value > Number.MAX_SAFE_INTEGER
    ) {
      throw new Error("Presupuesto invalido.");
    }

    return value;
  }

  const minPrice = price(data.minPrice);
  const maxPrice = price(data.maxPrice);

  if (
    minPrice !== null &&
    maxPrice !== null &&
    minPrice > maxPrice
  ) {
    throw new Error("Rango de presupuesto invalido.");
  }

  if (
    category === "REAL_ESTATE" &&
    (minPrice !== null || maxPrice !== null)
  ) {
    throw new Error("Debe distinguirse venta de renta.");
  }

  const location = data.location ?? "";

  if (typeof location !== "string" || location.length > 128) {
    throw new Error("Ubicacion invalida.");
  }

  const rawFeatures = data.features ?? [];

  if (!Array.isArray(rawFeatures) || rawFeatures.length > 20) {
    throw new Error("Caracteristicas invalidas.");
  }

  const features: string[] = [];

  for (const item of rawFeatures) {
    if (typeof item !== "string" || item.length > 80) {
      throw new Error("Caracteristica invalida.");
    }

    const value = item.trim();

    if (value && !features.includes(value)) {
      features.push(value);
    }
  }

  return {
    currency,
    minPrice,
    maxPrice,
    location: location.trim(),
    features,
  };
}

export async function getConciergePreferences(inquiryId: string) {
  return prisma.$transaction(async tx => {
    const actor = await requireConciergeActor(tx);
    const inquiry = await requireInquiryAccess(actor, inquiryId, tx);

    if (!inquiry.matchingPreferences) return null;

    return normalizeConciergePreferences(
      inquiry.matchingPreferences,
      inquiry.category
    );
  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });
}

export async function saveConciergePreferences(
  inquiryId: string,
  input: unknown,
  expectedUpdatedAt: string
) {
  const expected = new Date(expectedUpdatedAt);

  if (!Number.isFinite(expected.getTime())) {
    throw new Error("Version invalida.");
  }

  return prisma.$transaction(async tx => {
    const actor = await requireConciergeActor(tx);
    const inquiry = await requireInquiryAccess(actor, inquiryId, tx);

    const preferences = normalizeConciergePreferences(
      input,
      inquiry.category
    );

    const result = await tx.conciergeInquiry.updateMany({
      where: {
        AND: [
          { id: inquiryId },
          conciergeInquiryScope(actor),
          { updatedAt: expected },
          { category: inquiry.category },
        ],
      },
      data: {
        matchingPreferences: preferences,
      },
    });

    if (result.count !== 1) {
      throw new Error(
        "La solicitud cambio. Actualiza antes de guardar."
      );
    }

    return preferences;
  }, {
    isolationLevel: "Serializable",
    maxWait: 5000,
    timeout: 15000,
  });
}
