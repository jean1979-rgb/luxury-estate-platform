import "server-only";

import {
  getConciergeIntelligenceHistory,
} from "@/lib/intelligence/concierge-history";

const labels: Record<string, string> = {
  PAGE_VIEWED: "Consulta de página",
  ASSET_VIEWED: "Consulta del activo",
  PHOTO_GALLERY_OPENED: "Apertura de galería",
  PHOTO_VIEWED: "Consulta de fotografía",
  VIDEO_OPENED: "Apertura de video",
  VIEWER360_OPENED: "Apertura del visor 360°",
  VIEWER360_ENGAGED: "Interacción 360°",
  VIEWER360_SCENE_CHANGED: "Cambio de escena 360°",
  ENGAGEMENT_RECORDED: "Actividad registrada",
  INFORMATION_REQUESTED: "Solicitud de información",
  ASSET_FAVORITED: "Activo guardado",
  SHARED_ASSET_OPENED: "Consulta de activo compartido",
};

const date = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export default async function ConciergeIntelligencePanel({
  inquiryId,
}: {
  inquiryId: string;
}) {
  const history = await getConciergeIntelligenceHistory(inquiryId)
    .catch(() => null);

  const counts = new Map<string, number>();

  if (history?.linked) {
    for (const event of history.events) {
      if (!Object.hasOwn(labels, event.type)) continue;
      counts.set(event.type, (counts.get(event.type) ?? 0) + 1);
    }
  }

  const recent = history?.linked
    ? history.events.filter(event =>
        Object.hasOwn(labels, event.type) &&
        event.type !== "ENGAGEMENT_RECORDED"
      ).slice(0, 20)
    : [];

  return (
    <section className="mt-6 space-y-5 rounded-2xl border border-white/10 bg-[#111214] p-5 text-white">
      <header>
        <p className="text-xs uppercase tracking-widest text-[#b99a60]">
          Private Estates México
        </p>
        <h2 className="mt-2 text-xl font-medium">
          Intelligence
        </h2>
        <p className="mt-1 text-sm text-white/50">
          Actividad autorizada relacionada con esta solicitud.
        </p>
      </header>

      {!history ? (
        <p className="text-sm text-white/50">
          Historial temporalmente no disponible.
        </p>
      ) : !history.linked ? (
        <p className="text-sm text-white/50">
          No existe una vinculación autorizada y vigente
          para esta solicitud.
        </p>
      ) : history.events.length === 0 ? (
        <p className="text-sm text-white/50">
          Vinculación vigente. Sin actividad posterior registrada.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Visitas al activo", "ASSET_VIEWED"],
              ["Fotografías", "PHOTO_VIEWED"],
              ["Aperturas de video", "VIDEO_OPENED"],
              ["Interacciones 360°", "VIEWER360_ENGAGED"],
            ].filter(([, type]) => counts.has(type))
              .map(([label, type]) => (
                <div key={type} className="rounded-xl border border-white/10 p-4">
                  <p className="text-xs text-white/50">{label}</p>
                  <p className="mt-2 text-2xl text-[#e2c895]">
                    {counts.get(type)}
                  </p>
                </div>
              ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">
              Actividad reciente
            </h3>

            {recent.length === 0 && (
              <p className="text-sm text-white/40">
                Sin interacciones de contenido recientes.
              </p>
            )}

            {recent.map((event, index) => (
              <div
                key={index}
                className="flex flex-wrap justify-between gap-2 border-b border-white/10 py-3 text-sm"
              >
                <span>{labels[event.type]}</span>
                <time
                  dateTime={event.occurredAt.toISOString()}
                  className="text-xs text-white/50"
                >
                  {date.format(event.occurredAt)}
                </time>
              </div>
            ))}
          </div>

          <p className="text-xs text-white/40">
            Resumen de hasta 200 eventos autorizados.
            Se muestran hasta 20 interacciones recientes.
            Horario de Ciudad de México.
          </p>
        </>
      )}
    </section>
  );
}
