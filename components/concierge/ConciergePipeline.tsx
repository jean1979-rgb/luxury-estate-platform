import Link from "next/link";

import type {
  getConciergePipeline,
} from "@/lib/concierge/opportunities";

import {
  OPPORTUNITY_STAGE_LABELS,
  isOpportunityStage,
} from "@/lib/concierge/config";

type Pipeline = Awaited<
  ReturnType<typeof getConciergePipeline>
>;

export default function ConciergePipeline({
  pipeline,
  isAdmin,
}: {
  pipeline: Pipeline;
  isAdmin: boolean;
}) {
  const base = isAdmin
    ? "/admin/concierge"
    : "/broker/concierge";

  const open = pipeline.stages
    .filter(
      (item) =>
        item.stage !== "WON" &&
        item.stage !== "LOST"
    )
    .reduce(
      (sum, item) => sum + item.count,
      0
    );

  const won =
    pipeline.stages.find(
      (item) => item.stage === "WON"
    )?.count ?? 0;

  const lost =
    pipeline.stages.find(
      (item) => item.stage === "LOST"
    )?.count ?? 0;

  const metrics = [
    ["Oportunidades totales", pipeline.total],
    ["Operaciones abiertas", open],
    ["Operaciones ganadas", won],
    ["Operaciones perdidas", lost],
  ] as const;

  return (
    <main className="min-h-screen bg-[#101112] p-5 text-[#f5f1eb] md:p-10">

      <Link
        href={base}
        className="text-sm text-[#d6c3a1]"
      >
        ← State Concierge
      </Link>

      <header className="my-8">

        <p className="text-xs uppercase tracking-[0.3em] text-[#d6c3a1]">
          Private Estates Mexico
        </p>

        <h1 className="mt-3 text-4xl font-light">
          Sales Pipeline
        </h1>

        <p className="mt-3 text-sm text-white/50">
          {isAdmin
            ? "Oportunidades comerciales globales"
            : "Oportunidades comerciales asignadas"}
        </p>

      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        {metrics.map(([label, value]) => (
          <article
            key={label}
            className="rounded-2xl border border-white/10 bg-[#171819] p-5"
          >
            <p className="text-xs text-white/50">
              {label}
            </p>

            <p className="mt-3 text-4xl font-light text-[#d6c3a1]">
              {value}
            </p>
          </article>
        ))}

      </section>

      <section className="mt-8 rounded-2xl border border-white/10 bg-[#171819] p-6">

        <h2 className="text-xl font-light">
          Valor comercial por moneda y etapa
        </h2>

        <p className="mt-2 text-xs text-white/40">
          Valores estimados de operaciones.
          No representan ingresos ni comisiones cobradas.
        </p>

        {pipeline.totals.length === 0 ? (
          <p className="mt-5 text-sm text-white/40">
            Sin operaciones registradas.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">

            <table className="w-full min-w-[450px] text-left text-sm">

              <thead className="border-b border-white/10 text-xs text-white/40">
                <tr>
                  <th className="p-3">Moneda</th>
                  <th className="p-3">Etapa</th>
                  <th className="p-3">Operaciones</th>
                  <th className="p-3">Valor estimado</th>
                </tr>
              </thead>

              <tbody>

                {pipeline.totals.map((item) => (
                  <tr
                    key={`${item.currency}:${item.stage}`}
                    className="border-b border-white/5"
                  >

                    <td className="p-3">
                      {item.currency}
                    </td>

                    <td className="p-3">
                      {isOpportunityStage(item.stage)
                        ? OPPORTUNITY_STAGE_LABELS[item.stage]
                        : item.stage}
                    </td>

                    <td className="p-3">
                      {item._count._all}
                    </td>

                    <td className="p-3 text-[#d6c3a1]">
                      {item._sum.estimatedValue
                        ? item._sum.estimatedValue.toFixed(2)
                        : "Sin valor definido"}
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

      </section>

      <section className="mt-8">

        <h2 className="mb-4 text-xl font-light">
          Embudo comercial
        </h2>

        {pipeline.total > pipeline.displayed && (
          <p className="mb-4 text-xs text-white/50">
            Se muestran las {pipeline.displayed} oportunidades
            distribuidas por etapa comercial.
              Se muestran hasta 50 por etapa.
              Los indicadores incluyen todas las autorizadas.
          </p>
        )}

        {pipeline.unknownStageCount > 0 && (
          <p role="status" className="mb-4 text-xs text-amber-300">
            Existen {pipeline.unknownStageCount} oportunidades
            con etapas históricas no reconocidas.
            Se incluyen en el total general.
          </p>
        )}

        <div className="flex gap-4 overflow-x-auto pb-5">

          {pipeline.stages.map((group) => (
            <section
              key={group.stage}
              className="w-[290px] shrink-0 rounded-2xl border border-white/10 bg-[#171819] p-4"
            >

              <header className="mb-5 flex items-center justify-between gap-3">

                <h3 className="text-sm font-medium text-[#d6c3a1]">
                  {OPPORTUNITY_STAGE_LABELS[group.stage]}
                </h3>

                <span className="rounded-lg bg-white/5 px-3 py-1 text-xs">
                  {group.count}
                </span>

              </header>

              {group.count > group.opportunities.length && (
                <p className="mb-3 text-xs text-white/40">
                  Mostrando {group.opportunities.length} de {group.count}
                </p>
              )}

              <div className="space-y-3">

                {group.opportunities.length === 0 && (
                  <p className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-white/30">
                    Sin oportunidades en esta vista
                  </p>
                )}

                {group.opportunities.map((item) => (
                  <Link
                    key={item.id}
                    href={`${base}/${encodeURIComponent(item.inquiry.id)}#opportunities`}
                    className="block rounded-xl border border-white/10 bg-[#101112] p-4 transition hover:border-[#d6c3a1]/50"
                  >

                    <p className="text-[10px] uppercase tracking-wider text-white/40">
                      {item.inquiry.category}
                    </p>

                    <h4 className="mt-2 text-sm font-medium">
                      {item.title}
                    </h4>

                    <p className="mt-2 text-xs text-white/50">
                      {item.inquiry.contact.fullName}
                    </p>

                    <p className="mt-4 text-sm text-[#d6c3a1]">
                      {item.estimatedValue
                        ? `${item.currency} ${item.estimatedValue.toFixed(2)}`
                        : "Valor por definir"}
                    </p>

                    <div className="mt-3 flex justify-between text-xs text-white/50">
                      <span>Probabilidad</span>
                      <span>{item.probability}%</span>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">

                      <div
                        className="h-full rounded-full bg-[#d6c3a1]"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, item.probability)
                          )}%`,
                        }}
                      />

                    </div>

                    {item.expectedCloseAt && (
                      <p className="mt-3 text-xs text-white/40">
                        Cierre previsto:{" "}
                        {item.expectedCloseAt.toISOString().slice(0, 10)}
                      </p>
                    )}

                  </Link>
                ))}

              </div>

            </section>
          ))}

        </div>

      </section>

    </main>
  );
}
