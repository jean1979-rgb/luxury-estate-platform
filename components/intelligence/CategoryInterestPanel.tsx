import "server-only";

import { getCategoryInterests } from "@/lib/intelligence/category-interests";
import type { IntelligencePeriod } from "@/lib/intelligence/admin-overview";

const labels: Record<string, string> = {
  REAL_ESTATE: "Real Estate",
  YACHTS: "Yachts",
  AVIATION: "Aviation",
  AUTOMOBILES: "Automobiles",
  MOTORCYCLES: "Motorcycles",
  WATCHES: "Watches",
  ART_ANTIQUES: "Art & Antiques",
};

export default async function CategoryInterestPanel({
  days,
  role,
}: {
  days: IntelligencePeriod;
  role: "ADMIN" | "BROKER";
}) {
  const data = await getCategoryInterests(days, role)
    .catch(() => null);

  return (
    <section className="space-y-5 rounded-xl border border-white/10 bg-[#111214] p-5">
      <header>
        <h2 className="text-2xl font-light">
          Intereses entre categorías
        </h2>
        <p className="mt-1 text-sm text-white/50">
          Visitantes que consultaron activos de distintas categorías.
        </p>
      </header>

      {data === null ? (
        <p className="text-sm text-white/50">
          Estadísticas temporalmente no disponibles.
        </p>
      ) : data.length === 0 ? (
        <p className="text-sm text-white/50">
          Aún no hay suficientes coincidencias para mostrar tendencias.
        </p>
      ) : (
        <div className="space-y-4">
          {data.map(item => (
            <div
              key={item.firstCategory + ":" + item.secondCategory}
              className="space-y-2"
            >
              <div className="flex justify-between gap-3 text-sm">
                <span>
                  {labels[item.firstCategory]} · {labels[item.secondCategory]}
                </span>
                <span className="text-[#e2c895]">
                  {item.visitors.toLocaleString("es-MX")}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-[#b99a60]"
                  style={{
                    width: item.visitors /
                      Math.max(1, data[0].visitors) * 100 + "%",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-white/40">
        Se muestran coincidencias de al menos cinco visitantes.
        Un visitante puede aparecer en varias combinaciones.
        No se muestran identidades ni historiales individuales.
      </p>
    </section>
  );
}
