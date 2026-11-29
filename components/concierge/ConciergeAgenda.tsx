import Link from "next/link";

import type {
  getConciergeAgenda,
} from "@/lib/concierge/agenda";

import ConciergeCompleteActivity
  from "@/components/concierge/ConciergeCompleteActivity";

type Agenda = Awaited<
  ReturnType<typeof getConciergeAgenda>
>;

export default function ConciergeAgenda({
  agenda,
  isAdmin,
}: {
  agenda: Agenda;
  isAdmin: boolean;
}) {
  const base = isAdmin
    ? "/admin/concierge"
    : "/broker/concierge";

  const { overdue, upcoming, totalDisplayed } = agenda;

  const groups = [
    {
      title: "Actividades vencidas",
      items: overdue,
    },
    {
      title: "Próximas actividades",
      items: upcoming,
    },
  ];

  return (
    <main className="min-h-screen bg-[#101112] p-5 text-[#f5f1eb] md:p-10">

      <Link
        href={base}
        className="text-sm text-[#d6c3a1]"
      >
        ← State Concierge
      </Link>

      <header className="my-8">
        <h1 className="text-4xl font-light">
          Agenda comercial
        </h1>

        <p className="mt-3 text-sm text-white/50">
          {isAdmin
            ? "Seguimiento comercial global"
            : "Seguimientos de solicitudes asignadas"}
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">

        <div className="rounded-2xl border border-white/10 bg-[#171819] p-6">
          <p className="text-sm text-white/50">
            Vencidas en esta vista
          </p>

          <p className="mt-3 text-4xl font-light text-[#d6c3a1]">
            {overdue.length}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#171819] p-6">
          <p className="text-sm text-white/50">
            Próximas en esta vista
          </p>

          <p className="mt-3 text-4xl font-light text-[#d6c3a1]">
            {upcoming.length}
          </p>
        </div>

      </div>

      {totalDisplayed === 200 && (
        <p className="mt-4 text-xs text-white/50">
          Se muestran hasta 200 actividades pendientes.
        </p>
      )}

      {groups.map((group) => (
        <section
          key={group.title}
          className="mt-8"
        >

          <h2 className="mb-4 text-xl font-light">
            {group.title}
          </h2>

          {group.items.length === 0 ? (
            <p className="rounded-xl border border-white/10 p-6 text-sm text-white/40">
              No hay actividades pendientes en este grupo.
            </p>
          ) : (
            <div className="space-y-3">

              {group.items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-[#171819] p-5"
                >

                  <p className="text-xs text-[#d6c3a1]">
                    {item.scheduledAt
                      ? new Intl.DateTimeFormat("es-MX", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "America/Mexico_City",
                        }).format(item.scheduledAt)
                      : ""}
                  </p>

                  <h3 className="mt-2 text-lg font-light">
                    {item.subject || item.type}
                  </h3>

                  <Link
                    href={`${base}/${encodeURIComponent(item.inquiry.id)}`}
                    className="mt-2 block text-sm text-[#d6c3a1] hover:underline"
                  >
                    {item.inquiry.contact.fullName}
                  </Link>

                  <p className="mt-2 text-xs text-white/50">
                    {item.inquiry.category} · {item.inquiry.assetTitle}
                  </p>

                  {item.body && (
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm text-white/60">
                      {item.body}
                    </p>
                  )}

                  {item.isLegacy ? (
                    <Link
                      href={`${base}/${encodeURIComponent(item.inquiry.id)}`}
                      className="mt-3 inline-block rounded-lg border border-[#d6c3a1]/40 px-4 py-2 text-xs text-[#d6c3a1]"
                    >
                      Gestionar seguimiento
                    </Link>
                  ) : (
                    <ConciergeCompleteActivity id={item.id} />
                  )}

                </article>
              ))}

            </div>
          )}

        </section>
      ))}

    </main>
  );
}
