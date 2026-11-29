import "server-only";

import {
  normalizeConciergePreferences,
} from "@/lib/concierge/preferences";

import { prisma } from "@/lib/prisma";
import {
  requireConciergeActor,
  requireInquiryAccess,
} from "@/lib/concierge/access";

import {
  requireModuleActor,
  getModulePermissions,
} from "@/lib/modules/access";
import {
  getInventoryMatches,
  parseInventoryPrice,
} from "@/lib/intelligence/matching-service";

const labels: Record<string, string> = {
  REAL_ESTATE: "Real Estate",
  YACHTS: "Yachts",
  AVIATION: "Aviation",
  AUTOMOBILES: "Automobiles",
  MOTORCYCLES: "Motorcycles",
  WATCHES: "Watches",
  ART_ANTIQUES: "Art & Antiques",
};

export default async function InventoryMatchingPanel({
  basePath,
  days,
  filters,
  inquiryId,
}: {
  basePath: string;
  inquiryId?: string;
  days: number;
  filters: Record<string, string | string[] | undefined>;
}) {
  const actor = await requireModuleActor();
  const permissions = await getModulePermissions(actor);

  const inquiry = inquiryId
    ? await prisma.$transaction(async tx => {
        const conciergeActor = await requireConciergeActor(tx);
        return requireInquiryAccess(
          conciergeActor,
          inquiryId,
          tx
        );
      })
    : null;

  if (inquiryId && !inquiry) return null;

  const categories = permissions
    .map(item => item.category)
    .filter(category => !inquiry || category === inquiry.category);

  if (!categories.length) return null;

  function read(key: string, max = 128) {
    const value = filters[key];

    return typeof value === "string"
      ? value.trim().slice(0, max)
      : "";
  }

  const requested = inquiry ? "" : read("matchCategory");
  const category = categories.find(item => item === requested)
    ?? categories[0];

  const manual = !inquiry && read("matching") === "1";

  const saved = inquiry?.matchingPreferences
    ? normalizeConciergePreferences(
        inquiry.matchingPreferences,
        inquiry.category
      )
    : null;

  const currency = manual
    ? read("matchCurrency", 3) || "MXN"
    : saved?.currency ?? "MXN";

  const minText = manual
    ? read("matchMin", 32)
    : String(saved?.minPrice ?? "");

  const maxText = manual
    ? read("matchMax", 32)
    : String(saved?.maxPrice ?? "");

  const location = manual
    ? read("matchLocation")
    : saved?.location ?? "";

  const features = manual
    ? read("matchFeatures", 1620)
    : saved?.features.join(", ") ?? "";

  const submitted = manual || Boolean(saved);

  const min = parseInventoryPrice(minText);
  const max = parseInventoryPrice(maxText);

  const invalid =
    (Boolean(minText) && min === null) ||
    (Boolean(maxText) && max === null) ||
    (min !== null && max !== null && min > max) ||
    (category === "REAL_ESTATE" && Boolean(minText || maxText)) ||
    !["MXN", "USD", "EUR"].includes(currency) ||
    (Boolean(requested) && !categories.some(item => item === requested));

  const hasPreferences = Boolean(
    minText || maxText || location || features
  );

  const results = submitted && !invalid && hasPreferences
    ? await getInventoryMatches({
        category,
        currency,
        minPrice: min ?? undefined,
        maxPrice: max ?? undefined,
        locations: location ? [location] : [],
        features: saved && !manual
          ? saved.features
          : features
              .split(",")
              .map(item => item.trim())
              .filter(Boolean)
              .slice(0, 20),
      }, inquiry?.propertyId ?? inquiry?.listingId ?? undefined)
        .catch(() => null)
    : [];

  const fieldClass =
    "w-full rounded-lg border border-white/10 bg-[#18191c] px-3 py-2 text-sm text-white";

  return (
    <section
      id="inventory-matching"
      className="space-y-5 rounded-xl border border-[#b99a60]/30 bg-[#111214] p-5"
    >
      <header>
        <p className="text-xs uppercase tracking-widest text-[#b99a60]">
          State Concierge · Intelligence
        </p>
        <h2 className="mt-2 text-2xl font-light">
          {inquiry ? "Alternativas para esta solicitud" : "Matching de inventario"}
        </h2>
        <p className="mt-1 text-sm text-white/50">
          Encuentra alternativas según preferencias confirmadas por el cliente.
        </p>
      </header>

      {inquiry ? (
        <div className="rounded-lg border border-white/10 p-4 text-sm text-white/60">
          {saved
            ? "Alternativas calculadas con las preferencias guardadas."
            : "Guarda las preferencias del prospecto para calcular alternativas."}
          <a
            href="#concierge-preferences"
            className="mt-2 block text-[#b99a60]"
          >
            Editar preferencias
          </a>
        </div>
      ) : (
      <form
        action={basePath + "#inventory-matching"}
        method="get"
        className="space-y-4"
      >
        <input type="hidden" name="matching" value="1" />
        <input type="hidden" name="days" value={days} />

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="space-y-1 text-xs text-white/60">
            <span>Categoría</span>
            <select
              name="matchCategory"
              defaultValue={category}
              className={fieldClass}
            >
              {categories.map(item => (
                <option key={item} value={item}>
                  {labels[item] ?? item}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs text-white/60">
            <span>Moneda</span>
            <select
              name="matchCurrency"
              defaultValue={currency}
              className={fieldClass}
            >
              {["MXN", "USD", "EUR"].map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs text-white/60">
            <span>Presupuesto mínimo</span>
            <input
              name="matchMin"
              disabled={category === "REAL_ESTATE"}
              inputMode="decimal"
              maxLength={32}
              defaultValue={minText}
              placeholder="Opcional"
              className={fieldClass}
            />
          </label>

          <label className="space-y-1 text-xs text-white/60">
            <span>Presupuesto máximo</span>
            <input
              name="matchMax"
              disabled={category === "REAL_ESTATE"}
              inputMode="decimal"
              maxLength={32}
              defaultValue={maxText}
              placeholder="Opcional"
              className={fieldClass}
            />
          </label>

          <label className="space-y-1 text-xs text-white/60">
            <span>Ubicación exacta</span>
            <input
              name="matchLocation"
              maxLength={128}
              defaultValue={location}
              placeholder="Opcional"
              className={fieldClass}
            />
          </label>

          <label className="space-y-1 text-xs text-white/60">
            <span>Características</span>
            <input
              name="matchFeatures"
              maxLength={1620}
              defaultValue={features}
              placeholder="Ej. 3 recámaras, 3 baños"
              className={fieldClass}
            />
          </label>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-[#b99a60] px-5 py-2 text-sm font-medium text-black"
        >
          Buscar alternativas
        </button>
      </form>
      )}

      {submitted && invalid ? (
        <p className="text-sm text-amber-300">
          {category === "REAL_ESTATE" && (minText || maxText)
            ? "El presupuesto inmobiliario requiere distinguir venta de renta. Por ahora utiliza ubicación y características."
            : "Revisa el presupuesto, la moneda y la categoría."}
        </p>
      ) : submitted && !hasPreferences ? (
        <p className="text-sm text-white/50">
          Introduce al menos una preferencia.
        </p>
      ) : results === null ? (
        <p className="text-sm text-white/50">
          Matching temporalmente no disponible.
        </p>
      ) : submitted && results.length === 0 ? (
        <p className="text-sm text-white/50">
          No se encontraron coincidencias en el inventario autorizado.
        </p>
      ) : (
        <div className="space-y-2">
          {results.map(item => (
            <div
              key={item.assetId}
              className="flex items-center justify-between gap-4 rounded-lg border border-white/10 p-4"
            >
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                {item.matchedFeatures.length > 0 && (
                  <p className="mt-1 text-xs text-white/50">
                    {item.matchedFeatures.join(" · ")}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-lg text-[#e2c895]">
                {item.score}%
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs leading-relaxed text-white/40">
        Afinidad orientativa sobre inventario publicado y autorizado.
        Sin conversión automática de moneda.
        Las características estructuradas se limitan actualmente a Real Estate.
        No introduzcas nombres, teléfonos ni otros datos personales.
      </p>
    </section>
  );
}
