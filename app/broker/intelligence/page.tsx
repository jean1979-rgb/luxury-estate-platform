import InventoryMatchingPanel from "@/components/intelligence/InventoryMatchingPanel";
import CategoryInterestPanel from "@/components/intelligence/CategoryInterestPanel";
import AssetIntentPanel from "@/components/intelligence/AssetIntentPanel";
import Link from "next/link";
import AdminAssetStatistics from "@/components/intelligence/AdminAssetStatistics";
import {
  getBrokerIntelligenceAssets,
  parseIntelligenceAsset,
} from "@/lib/intelligence/admin-assets";
import { isModuleCategory } from "@/lib/modules/config";
import AdminActivityChart from "@/components/intelligence/AdminActivityChart";
import { redirect } from "next/navigation";
import { ModuleAccessError } from "@/lib/modules/access";
import {
  getBrokerIntelligenceOverview,
  parseIntelligencePeriod,
} from "@/lib/intelligence/admin-overview";
import { supportsIntelligence360 } from "@/lib/intelligence/events";

export const dynamic = "force-dynamic";

const labels: Record<string, string> = {
  REAL_ESTATE: "Real Estate",
  YACHTS: "Yachts",
  AVIATION: "Aviation",
  AUTOMOBILES: "Automobiles",
  MOTORCYCLES: "Motorcycles",
  WATCHES: "Watches",
  ART_ANTIQUES: "Art & Antiques",
};

const format = new Intl.NumberFormat("es-MX");

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return hours
    ? `${hours} h ${minutes} min`
    : `${minutes} min ${seconds % 60} s`;
}

export default async function BrokerIntelligencePage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; category?: string; asset?: string }>;
}) {
  const params = await searchParams;
  const days = parseIntelligencePeriod(params.days);

  const category = isModuleCategory(params.category)
    ? params.category
    : null;

  const selected = parseIntelligenceAsset(params.asset);

  let data;
  let assetData;

  try {
    [data, assetData] = await Promise.all([
      getBrokerIntelligenceOverview(days),
      getBrokerIntelligenceAssets(days, category, selected),
    ]);
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      redirect(error.status === 401 ? "/broker/login" : "/broker");
    }

    return (
      <main className="p-6 lg:p-10">
        <h1 className="text-3xl font-light">Intelligence</h1>
        <p className="mt-4 text-sm text-white/60">
          No fue posible consultar las estadísticas.
          Intenta nuevamente más tarde.
        </p>
      </main>
    );
  }

  const metrics = [
    ["Visitantes únicos", format.format(data.visitors)],
    ["Visitantes recurrentes", format.format(data.returningVisitors)],
    ["Sesiones", format.format(data.sessions)],
    ["Páginas de mis activos", format.format(data.pageViews)],
    ["Visitas a activos", format.format(data.assetViews)],
    ["Tiempo activo", duration(data.activeSeconds)],
    ["Fotografías vistas", format.format(data.photoViews)],
    ["Aperturas de video", format.format(data.videoOpens)],
    ["Aperturas 360°", format.format(data.viewer360Opens)],
    ["Interacciones 360°", format.format(data.viewer360Interactions)],
  ];

  return (
    <main className="min-w-0 space-y-8 p-5 lg:p-10">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#b99a60]">
            Private Estates México
          </p>
          <h1 className="mt-2 text-4xl font-light">Intelligence</h1>
          <p className="mt-2 text-sm text-white/50">
            Comportamiento e interés en tus activos autorizados.
          </p>
        </div>

        <nav aria-label="Periodo" className="flex gap-2">
          {[7, 30, 90].map(period => (
            <Link
              key={period}
              href={"/broker/intelligence?" + new URLSearchParams({
                days: String(period),
                ...(category ? { category } : {}),
                ...(selected ? {
                  asset: selected.category + ":" + selected.id
                } : {}),
              }).toString()}
              className={`rounded-lg border px-4 py-2 text-sm ${
                period === days
                  ? "border-[#b99a60] text-[#e2c895]"
                  : "border-white/10 text-white/60"
              }`}
            >
              {period} días
            </Link>
          ))}
        </nav>
      </header>

      <div className="rounded-xl border border-white/10 p-4 text-sm text-white/60">
        {data.enabled
          ? "Captura de Intelligence habilitada."
          : "Captura de Intelligence desactivada."}
        {" "}Solo se incluyen visitantes con consentimiento vigente.
      </div>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {metrics.map(([label, value]) => (
          <article
            key={label}
            className="rounded-xl border border-white/10 bg-[#111214] p-5"
          >
            <p className="text-xs text-white/50">{label}</p>
            <p className="mt-3 text-3xl font-light tabular-nums text-[#e2c895]">
              {value}
            </p>
          </article>
        ))}
      </section>

      <AdminActivityChart data={data.daily} />

      <AdminAssetStatistics
        data={assetData}
        days={days}
        category={category}
        selected={Boolean(selected)}
        basePath="/broker/intelligence"
        authorizedCategories={data.categories.map(item => item.category)}
      />
      <CategoryInterestPanel days={days} role="BROKER" />
      <InventoryMatchingPanel
        basePath="/broker/intelligence"
        days={days}
        filters={(params) ?? {}}
      />


      {selected && (
        <AssetIntentPanel
          days={days}
          category={selected.category}
          assetId={selected.id}
          role="BROKER"
        />
      )}


      <section className="space-y-4">
        <h2 className="text-xl font-medium">Interés por categoría</h2>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="bg-white/5 text-white/50">
              <tr>
                {["Categoría", "Visitantes", "Visitas", "Fotos",
                  "Videos", "360°", "Tiempo activo"].map(label => (
                  <th key={label} className="p-4 text-left font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.categories.map(item => (
                <tr key={item.category} className="border-t border-white/10">
                  <td className="p-4 text-[#e2c895]">
                    {labels[item.category] ?? item.category}
                  </td>
                  <td className="p-4">{format.format(item.visitors)}</td>
                  <td className="p-4">{format.format(item.assetViews)}</td>
                  <td className="p-4">{format.format(item.photoViews)}</td>
                  <td className="p-4">{format.format(item.videoOpens)}</td>
                  <td className="p-4">
                    {supportsIntelligence360(item.category)
                      ? format.format(item.viewer360Opens)
                      : "No aplica"}
                  </td>
                  <td className="p-4">{duration(item.activeSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data.visitors === 0 && (
          <p className="rounded-xl border border-white/10 p-6 text-center text-sm text-white/50">
            No hay actividad registrada para el periodo seleccionado.
          </p>
        )}

        <p className="text-xs leading-relaxed text-white/40">
          Los visitantes recurrentes tienen al menos dos sesiones
          con actividad durante el periodo. Un visitante puede
          aparecer en varias categorías. El tiempo activo es una
          estimación de atención, no una duración exacta de reproducción.
        </p>
      </section>
    </main>
  );
}
