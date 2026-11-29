import "server-only";

import { getAssetIntentSummary } from "@/lib/intelligence/intent-service";
import type { IntelligencePeriod } from "@/lib/intelligence/admin-overview";

const levels = [
  ["VERY_HIGH", "Muy alto"],
  ["HIGH", "Alto"],
  ["MEDIUM", "Medio"],
  ["LOW", "Bajo"],
  ["NONE", "Sin señales suficientes"],
] as const;

const number = new Intl.NumberFormat("es-MX");

export default async function AssetIntentPanel({
  days,
  category,
  assetId,
  role,
}: {
  days: IntelligencePeriod;
  category: string;
  assetId: string;
  role: "ADMIN" | "BROKER";
}) {
  const data = await getAssetIntentSummary(
    days, category, assetId, role
  ).catch(() => null);

  if (!data) return null;

  if (role === "BROKER" && data.visitors < 5) {
    return (
      <section className="rounded-xl border border-white/10 bg-[#111214] p-5">
        <h2 className="text-xl font-light">
          Intención comercial del activo
        </h2>
        <p className="mt-2 text-sm text-white/50">
          Se necesitan al menos cinco visitantes para mostrar
          estadísticas de intención.
        </p>
      </section>
    );
  }


  const metrics = [
    ["Intención media", data.visitors ? data.averageScore + "/100" : "—"],
    ["Visitantes analizados", number.format(data.visitors)],
    ["Interés alto o muy alto", number.format(data.highIntentVisitors)],
    ["Visitantes que solicitaron información", number.format(data.informationRequests)],
  ];

  return (
    <section className="space-y-5 rounded-xl border border-[#b99a60]/30 bg-[#111214] p-5">
      <header>
        <p className="text-xs uppercase tracking-widest text-[#b99a60]">
          Intelligence
        </p>
        <h2 className="mt-2 text-2xl font-light">
          Intención comercial del activo
        </h2>
        <p className="mt-1 text-sm text-white/50">
          Intensidad del interés observado durante el periodo seleccionado.
        </p>
      </header>

      {data.visitors === 0 ? (
        <p className="rounded-lg border border-white/10 p-5 text-sm text-white/50">
          Todavía no hay actividad suficiente para calcular la intención.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {metrics.map(([label, value]) => (
              <div key={label} className="rounded-lg border border-white/10 p-4">
                <p className="text-xs text-white/50">{label}</p>
                <p className="mt-2 text-2xl text-[#e2c895]">{value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <h3 className="font-medium">Distribución del interés</h3>

            {levels.map(([key, label]) => {
              const count = data.distribution[key];
              const percent = Math.round(
                count / Math.max(1, data.visitors) * 100
              );

              return (
                <div key={key} className="space-y-2">
                  <div className="flex justify-between gap-3 text-sm">
                    <span>{label}</span>
                    <span className="text-white/60">
                      {number.format(count)} · {percent}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full bg-[#b99a60]"
                      style={{ width: percent + "%" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2 text-xs text-white/50">
        <span className="rounded-lg border border-white/10 px-3 py-2">
          Video: {data.videoAvailable ? "Disponible" : "No disponible"}
        </span>
        <span className="rounded-lg border border-white/10 px-3 py-2">
          Visor 360°: {data.viewer360Available ? "Disponible" : "No disponible"}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-white/40">
        Indicador orientativo basado en actividad con consentimiento vigente.
        No representa una probabilidad de compra ni identifica personas.
        La ponderación se adapta a los recursos multimedia disponibles.
      </p>
    </section>
  );
}
