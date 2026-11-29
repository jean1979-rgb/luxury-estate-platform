import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireConciergeActor,
  requireInquiryAccess,
} from "@/lib/concierge/access";
import {
  normalizeConciergePreferences,
} from "@/lib/concierge/preferences";
import {
  savePreferencesAndReturn,
} from "@/lib/concierge/preferences-action";

type Props = {
  inquiryId: string;
  basePath: string;
  status?: string;
};

const field =
  "w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white";

export default async function ConciergePreferencesPanel({
  inquiryId,
  basePath,
  status,
}: Props) {
  const inquiry = await prisma.$transaction(async tx => {
    const actor = await requireConciergeActor(tx);
    return requireInquiryAccess(actor, inquiryId, tx);
  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });

  const preferences = normalizeConciergePreferences(
    inquiry.matchingPreferences ?? {},
    inquiry.category
  );

  const realEstate = inquiry.category === "REAL_ESTATE";

  const save = savePreferencesAndReturn.bind(
    null,
    inquiry.id,
    inquiry.updatedAt.toISOString(),
    basePath
  );

  return (
    <section
      id="concierge-preferences"
      className="space-y-5 rounded-xl border border-white/10 bg-[#111111] p-5 text-white"
    >
      <div>
        <h2 className="text-lg font-semibold text-[#c9a66b]">
          Preferencias del prospecto
        </h2>
        <p className="mt-1 text-sm text-white/60">
          Registra únicamente las preferencias expresadas
          por el cliente para esta solicitud.
        </p>
      </div>

      {status === "saved" && (
        <p role="status" className="text-sm text-green-400">
          Preferencias guardadas correctamente.
        </p>
      )}

      {status === "error" && (
        <p role="alert" className="text-sm text-red-400">
          No fue posible guardar. Revisa los datos
          o actualiza la solicitud antes de intentarlo nuevamente.
        </p>
      )}

      <form action={save} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="space-y-1 text-sm">
            <span>Moneda</span>
            <select
              name="currency"
              defaultValue={preferences.currency}
              className={field}
            >
              <option value="MXN">MXN</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span>Presupuesto mínimo</span>
            <input
              name="minPrice"
              inputMode="decimal"
              defaultValue={preferences.minPrice ?? ""}
              disabled={realEstate}
              maxLength={24}
              className={field}
            />
          </label>

          <label className="space-y-1 text-sm">
            <span>Presupuesto máximo</span>
            <input
              name="maxPrice"
              inputMode="decimal"
              defaultValue={preferences.maxPrice ?? ""}
              disabled={realEstate}
              maxLength={24}
              className={field}
            />
          </label>
        </div>

        {realEstate && (
          <p className="text-xs text-white/50">
            El presupuesto inmobiliario requiere distinguir
            precios de venta y renta.
          </p>
        )}

        <label className="block space-y-1 text-sm">
          <span>Ubicación preferida</span>
          <input
            name="location"
            defaultValue={preferences.location}
            maxLength={128}
            className={field}
          />
        </label>

        <label className="block space-y-1 text-sm">
          <span>Características preferidas</span>
          <textarea
            name="features"
            defaultValue={preferences.features.join(", ")}
            placeholder="Separadas por comas"
            maxLength={1620}
            rows={3}
            className={field}
          />
        </label>

        <button
          type="submit"
          className="rounded-lg bg-[#c9a66b] px-5 py-2 text-sm font-semibold text-black"
        >
          Guardar preferencias
        </button>
      </form>

      <p className="text-xs text-white/50">
        Preferencias privadas de esta solicitud.
        No se deducen automáticamente de la navegación.
      </p>
    </section>
  );
}
