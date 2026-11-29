import Link from "next/link";

import type {
  getConciergeDashboard,
} from "@/lib/concierge/dashboard";

import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_INTENT_LABELS,
  isInquiryStatus,
  isInquiryIntent,
} from "@/lib/concierge/config";

type Dashboard = Awaited<
  ReturnType<typeof getConciergeDashboard>
>;

type Props = {
  dashboard: Dashboard;
  isAdmin: boolean;
};

const CATEGORY_LABELS: Record<string, string> = {
  REAL_ESTATE: "Real Estate",
  YACHTS: "Yachts",
  AVIATION: "Aviation",
  AUTOMOBILES: "Automobiles",
  MOTORCYCLES: "Motorcycles",
  WATCHES: "Watches",
  ART_ANTIQUES: "Art & Antiques",
};

const PRIORITY_LABELS: Record<string, string> = {
  LOW: "Baja",
  NORMAL: "Normal",
  HIGH: "Alta",
  URGENT: "Urgente",
};

export default function ConciergeDashboard({
  dashboard,
  isAdmin,
}: Props) {
  const { metrics, categories, recent } =
    dashboard;

  const cards = [
    {
      label: "Solicitudes totales",
      value: metrics.total,
    },
    {
      label: "Nuevas solicitudes",
      value: metrics.newInquiries,
    },
    {
      label: "Calificadas",
      value: metrics.qualified,
    },
    {
      label: "En seguimiento",
      value: metrics.inProgress,
    },
    {
      label: "Seguimientos vencidos",
      value: metrics.overdue,
    },
    {
      label: "Oportunidades abiertas",
      value: metrics.openOpportunities,
    },
    ...(isAdmin
      ? [{
          label: "Sin responsable",
          value: metrics.unassigned,
        }]
      : []),
  ];

  return (
    <main className="min-h-screen bg-[#101112] p-5 text-[#f5f1eb] md:p-10">

      <header className="mb-10">
        <p className="text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
          Private Estates Mexico
        </p>

        <h1 className="mt-3 text-4xl font-light md:text-5xl">
          State Concierge
        </h1>

        <p className="mt-3 text-sm text-white/50">
          {isAdmin
            ? "Centro de gestión comercial global"
            : "Gestión de solicitudes asignadas"}
        </p>
        <Link
          href={`/${isAdmin ? "admin" : "broker"}/concierge/agenda`}
          className="mt-5 inline-flex rounded-xl border border-[#d6c3a1]/40 px-5 py-3 text-sm text-[#d6c3a1]"
        >
          Agenda comercial →
        </Link>
        <Link
          href={`/${isAdmin ? "admin" : "broker"}/concierge/pipeline`}
          className="ml-3 mt-5 inline-flex rounded-xl border border-[#d6c3a1]/40 px-5 py-3 text-sm text-[#d6c3a1]"
        >
          Sales Pipeline →
        </Link>
        <Link
          href={`/${isAdmin ? "admin" : "broker"}/concierge/inquiries`}
          className="ml-3 mt-5 inline-flex rounded-xl bg-[#d6c3a1] px-5 py-3 text-sm font-semibold text-black"
        >
          Todas las solicitudes →
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        {cards.map((card) => (
          <article
            key={card.label}
            className="rounded-2xl border border-white/10 bg-[#171819] p-5"
          >
            <p className="text-xs text-white/50">
              {card.label}
            </p>

            <p className="mt-3 text-4xl font-light tabular-nums text-[#d6c3a1]">
              {card.value}
            </p>
          </article>
        ))}

      </section>

      <section className="mt-8 rounded-2xl border border-white/10 bg-[#171819] p-6">

        <h2 className="text-xl font-light">
          Actividad por categoría
        </h2>

        <div className="mt-6 space-y-5">

          {categories.map((item) => (
            <div key={item.category}>

              <div className="mb-2 flex justify-between text-sm">

                <span className="text-white/70">
                  {CATEGORY_LABELS[item.category]}
                </span>

                <span className="tabular-nums text-[#d6c3a1]">
                  {item.count}
                </span>

              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-white/5">

                <div
                  className="h-full rounded-full bg-[#d6c3a1]"
                  style={{
                    width: `${
                      metrics.total
                        ? item.count / metrics.total * 100
                        : 0
                    }%`,
                  }}
                />

              </div>

            </div>
          ))}

        </div>

      </section>

      <section className="mt-8 rounded-2xl border border-white/10 bg-[#171819] p-6">

        <div className="mb-6">
          <h2 className="text-xl font-light">
            Solicitudes recientes
          </h2>

          <p className="mt-2 text-xs text-white/40">
            Últimas 25 solicitudes autorizadas. Consulta el historial completo desde Todas las solicitudes.
          </p>
        </div>

        {recent.length === 0 ? (

          <div className="rounded-xl border border-dashed border-white/10 px-6 py-16 text-center">

            <p className="text-lg font-light">
              No hay solicitudes comerciales
            </p>

            <p className="mt-3 text-sm text-white/40">
              Las solicitudes registradas aparecerán aquí.
            </p>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[850px] text-left text-sm">

              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/40">
                <tr>
                  <th className="p-3">Contacto</th>
                  <th className="p-3">Activo</th>
                  <th className="p-3">Categoría</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3">Intención</th>
                  <th className="p-3">Prioridad</th>
                  <th className="p-3">Fecha</th>
                </tr>
              </thead>

              <tbody>

                {recent.map((item) => (

                  <tr
                    key={item.id}
                    className="border-b border-white/5 hover:bg-white/[0.025]"
                  >

                    <td className="p-3">
                      <Link
                        href={`/${isAdmin ? "admin" : "broker"}/concierge/${encodeURIComponent(item.id)}`}
                        className="text-[#d6c3a1] hover:underline"
                      >
                        {item.contact.fullName}
                      </Link>
                    </td>

                    <td className="p-3">
                      {item.assetTitle}
                    </td>

                    <td className="p-3 text-[#d6c3a1]">
                      {CATEGORY_LABELS[item.category] ??
                        item.category}
                    </td>

                    <td className="p-3">
                      {isInquiryStatus(item.status)
                        ? INQUIRY_STATUS_LABELS[item.status]
                        : item.status}
                    </td>

                    <td className="p-3">
                      {isInquiryIntent(item.intent)
                        ? INQUIRY_INTENT_LABELS[item.intent]
                        : item.intent}
                    </td>

                    <td className="p-3">
                      {PRIORITY_LABELS[item.priority] ??
                        item.priority}
                    </td>

                    <td className="p-3 text-white/50">
                      {new Intl.DateTimeFormat("es-MX", {
                        dateStyle: "medium",
                        timeZone: "America/Mexico_City",
                      }).format(item.createdAt)}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </section>

    </main>
  );
}
