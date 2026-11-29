import Link from "next/link";
import type { getAdminIntelligenceAssets } from "@/lib/intelligence/admin-assets";
import type { IntelligencePeriod } from "@/lib/intelligence/admin-overview";

type Data = Awaited<ReturnType<typeof getAdminIntelligenceAssets>>;

const labels: Record<string, string> = {
  REAL_ESTATE: "Real Estate",
  YACHTS: "Yachts",
  AVIATION: "Aviation",
  AUTOMOBILES: "Automobiles",
  MOTORCYCLES: "Motorcycles",
  WATCHES: "Watches",
  ART_ANTIQUES: "Art & Antiques",
};

const surfaces: Record<string, string> = {
  PAGE: "Página",
  GALLERY: "Galería",
  VIDEO: "Video",
  VIEWER360: "Visor 360°",
};

const number = new Intl.NumberFormat("es-MX");

function duration(seconds: number) {
  return Math.floor(seconds / 60) + " min " + seconds % 60 + " s";
}

function supports360(category: string) {
  return ["REAL_ESTATE", "YACHTS", "AVIATION", "AUTOMOBILES"]
    .includes(category);
}

export default function AdminAssetStatistics({
  data,
  days,
  category,
  selected,
  basePath = "/admin/intelligence",
  authorizedCategories,
}: {
  data: Data;
  days: IntelligencePeriod;
  category: string | null;
  selected: boolean;
  basePath?: "/admin/intelligence" | "/broker/intelligence";
  authorizedCategories?: readonly string[];
}) {
  function href(filter?: string, asset?: string) {
    const params = new URLSearchParams({ days: String(days) });

    if (filter) params.set("category", filter);
    if (asset) params.set("asset", asset);

    return basePath + "?" + params.toString() + "#asset-statistics";
  }

  const detail = data.detail;

  const metrics: [string, string | number][] = detail ? [
    ["Visitantes únicos", detail.visitors],
    ["Recurrentes", detail.returningVisitors],
    ["Sesiones", detail.sessions],
    ["Visitas", detail.assetViews],
    ["Galería abierta", detail.galleryOpens],
    ["Fotos vistas", detail.photoViews],
    ["Aperturas de video", detail.videoOpens],
    ["Tiempo activo", duration(detail.activeSeconds)],
    ...(supports360(detail.category) ? [
      ["Aperturas 360°", detail.viewer360Opens],
      ["Interacciones 360°", detail.viewer360Interactions],
      ["Cambios de escena", detail.sceneChanges],
    ] as [string, number][] : []),
  ] : [];

  return (
    <section id="asset-statistics" className="scroll-mt-6 space-y-5">
      <div>
        <h2 className="text-2xl font-light">Intelligence por activo</h2>
        <p className="mt-1 text-sm text-white/50">
          Ranking por visitas, visitantes únicos y tiempo activo.
        </p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Categorías">
        {Object.entries({ ALL: "Todas", ...labels })
          .filter(([key]) =>
            key === "ALL" ||
            !authorizedCategories ||
            authorizedCategories.includes(key)
          ).map(([key, label]) => (
          <Link
            key={key}
            href={href(key === "ALL" ? undefined : key)}
            className={
              "rounded-lg border px-3 py-2 text-xs " +
              ((category ?? "ALL") === key
                ? "border-[#b99a60] text-[#e2c895]"
                : "border-white/10 text-white/50")
            }
          >
            {label}
          </Link>
        ))}
      </nav>

      {selected && !detail && (
        <p className="rounded-xl border border-white/10 p-5 text-sm text-white/50">
          No hay estadísticas disponibles para el activo seleccionado.
        </p>
      )}

      {detail && (
        <article className="space-y-6 rounded-xl border border-[#b99a60]/30 bg-[#111214] p-5">
          <header className="flex flex-wrap justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#b99a60]">
                {labels[detail.category]}
              </p>
              <h3 className="mt-2 text-2xl font-light">{detail.title}</h3>
            </div>
            <Link href={href(category ?? undefined)} className="text-sm text-[#e2c895]">
              Cerrar detalle
            </Link>
          </header>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {metrics.map(([label, value]) => (
              <div key={label} className="rounded-lg border border-white/10 p-4">
                <p className="text-xs text-white/50">{label}</p>
                <p className="mt-2 text-xl text-[#e2c895]">
                  {typeof value === "number" ? number.format(value) : value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-medium">Fotografías más consultadas</h4>
              {data.photos.length === 0 && (
                <p className="text-sm text-white/40">Sin interacciones registradas.</p>
              )}
              {data.photos.slice(0, 20).map(photo => (
                <div key={photo.photoIndex} className="flex justify-between border-b border-white/10 py-2 text-sm">
                  <span>Posición {photo.photoIndex + 1}</span>
                  <span className="text-white/60">
                    {number.format(photo.views)} vistas · {number.format(photo.visitors)} visitantes
                  </span>
                </div>
              ))}
              <p className="text-xs text-white/40">
                Posición registrada en la galería al momento de la interacción.
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="font-medium">Distribución del tiempo activo</h4>
              {data.surfaces.length === 0 && (
                <p className="text-sm text-white/40">Sin tiempo activo registrado.</p>
              )}
              {data.surfaces
                .filter(item => item.surface !== "VIEWER360" || supports360(detail.category))
                .map(item => (
                  <div key={item.surface} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>{surfaces[item.surface] ?? item.surface}</span>
                      <span className="text-white/60">{duration(item.activeSeconds)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/5">
                      <div className="h-full rounded-full bg-[#b99a60]" style={{
                        width: String(Math.min(100,
                          item.activeSeconds / Math.max(1, detail.activeSeconds) * 100
                        )) + "%",
                      }} />
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {supports360(detail.category) && (
            <div className="space-y-3">
              <h4 className="font-medium">Escenas 360° seleccionadas</h4>
              {data.scenes.length === 0 && (
                <p className="text-sm text-white/40">Sin cambios de escena registrados.</p>
              )}
              {data.scenes.slice(0, 20).map(scene => (
                <div key={scene.sceneId} className="flex flex-wrap justify-between gap-2 border-b border-white/10 py-2 text-sm">
                  <span className="break-all">{scene.sceneId}</span>
                  <span className="text-white/60">
                    {number.format(scene.views)} selecciones · {number.format(scene.visitors)} visitantes
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      )}

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-white/5 text-white/50">
            <tr>
              {["#", "Activo", "Categoría", "Visitas", "Visitantes",
                "Recurrentes", "Tiempo activo", "Detalle"].map(label => (
                <th key={label} className="p-4 text-left font-normal">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.ranking.map((item, index) => (
              <tr key={item.category + ":" + item.id} className="border-t border-white/10">
                <td className="p-4 text-white/40">{index + 1}</td>
                <td className="max-w-[280px] truncate p-4 text-[#e2c895]">{item.title}</td>
                <td className="p-4">{labels[item.category]}</td>
                <td className="p-4">{number.format(item.assetViews)}</td>
                <td className="p-4">{number.format(item.visitors)}</td>
                <td className="p-4">{number.format(item.returningVisitors)}</td>
                <td className="p-4">{duration(item.activeSeconds)}</td>
                <td className="p-4">
                  <Link className="text-[#e2c895]" href={href(
                    category ?? undefined,
                    item.category + ":" + item.id
                  )}>
                    Ver estadísticas
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {data.ranking.length === 0 && (
          <p className="p-8 text-center text-sm text-white/40">
            No hay activos con actividad registrada.
          </p>
        )}
      </div>

      <p className="text-xs text-white/40">
        Hasta 100 activos publicados con actividad y consentimiento vigente.
      </p>
    </section>
  );
}
