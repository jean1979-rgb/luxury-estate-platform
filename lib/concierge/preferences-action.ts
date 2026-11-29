"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveConciergePreferences } from "@/lib/concierge/preferences";
import { parseInventoryPrice } from "@/lib/intelligence/matching-service";

export async function updateConciergePreferences(
  inquiryId: string,
  expectedUpdatedAt: string,
  formData: FormData
) {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };

  const min = text("minPrice");
  const max = text("maxPrice");

  const minPrice = min ? parseInventoryPrice(min) : null;
  const maxPrice = max ? parseInventoryPrice(max) : null;

  if ((min && minPrice === null) || (max && maxPrice === null)) {
    throw new Error("Presupuesto invalido.");
  }

  await saveConciergePreferences(
    inquiryId,
    {
      currency: text("currency") || "MXN",
      minPrice,
      maxPrice,
      location: text("location"),
      features: text("features")
        .split(",")
        .map(value => value.trim())
        .filter(Boolean),
    },
    expectedUpdatedAt
  );

  revalidatePath("/admin/concierge");
  revalidatePath("/broker/concierge");
}

export async function savePreferencesAndReturn(
  inquiryId: string,
  expectedUpdatedAt: string,
  basePath: string,
  formData: FormData
) {
  if (
    !basePath.startsWith("/admin/concierge/") &&
    !basePath.startsWith("/broker/concierge/")
  ) {
    throw new Error("Ruta invalida.");
  }

  if (!basePath.endsWith("/" + encodeURIComponent(inquiryId))) {
    throw new Error("Solicitud invalida.");
  }

  let saved = false;

  try {
    await updateConciergePreferences(
      inquiryId,
      expectedUpdatedAt,
      formData
    );
    saved = true;
  } catch {
    saved = false;
  }

  revalidatePath(basePath);

  redirect(
    basePath +
    "?preferences=" +
    (saved ? "saved" : "error") +
    "#concierge-preferences"
  );
}
