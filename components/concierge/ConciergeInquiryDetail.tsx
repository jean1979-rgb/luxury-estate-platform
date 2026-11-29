import ConciergeOpportunityForm from "@/components/concierge/ConciergeOpportunityForm";

import ConciergeActivityForm from "@/components/concierge/ConciergeActivityForm";
import ConciergeCompleteActivity from "@/components/concierge/ConciergeCompleteActivity";

import Link from "next/link";

import type {
  getConciergeInquiryDetail,
} from "@/lib/concierge/inquiry-detail";

import {
  INQUIRY_INTENT_LABELS,
  isInquiryIntent,
} from "@/lib/concierge/config";

import ConciergeInquiryEditor
  from "@/components/concierge/ConciergeInquiryEditor";

type Detail = Awaited<
  ReturnType<typeof getConciergeInquiryDetail>
>;

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  }).format(date);
}

export default function ConciergeInquiryDetail({
  detail,
  isAdmin,
}: {
  detail: Detail;
  isAdmin: boolean;
}) {
  const { inquiry, assignees } = detail;
  const contact = inquiry.contact;

  const base = isAdmin
    ? "/admin/concierge"
    : "/broker/concierge";

  const contactFields = [
    ["Correo", contact.email],
    ["Teléfono", contact.phone],
    ["País", contact.country],
    ["Idioma", contact.preferredLanguage],
    ["Canal preferido", contact.preferredChannel],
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

        <p className="text-xs uppercase tracking-[0.25em] text-[#d6c3a1]">
          Expediente comercial
        </p>

        <h1 className="mt-3 text-4xl font-light">
          {contact.fullName}
        </h1>

        <p className="mt-3 text-sm text-white/50">
          Solicitud registrada el{" "}
          {formatDate(inquiry.createdAt)}
        </p>

      </header>

      <div className="grid gap-5 lg:grid-cols-2">

        <section className="rounded-2xl border border-white/10 bg-[#171819] p-6">

          <h2 className="mb-6 text-xl font-light text-[#d6c3a1]">
            Datos del contacto
          </h2>

          <dl className="space-y-4">

            {contactFields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-white/40">
                  {label}
                </dt>
                <dd className="mt-1 break-words text-sm">
                  {value || "No registrado"}
                </dd>
              </div>
            ))}

          </dl>

          <div className="mt-6 flex flex-wrap gap-3">

            {contact.email && (
              <a
                href={`mailto:${contact.email}`}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm"
              >
                Enviar correo
              </a>
            )}

            {contact.phone &&
              /^\+[1-9]\d{7,14}$/.test(contact.phone) && (
                <a
                  href={`https://wa.me/${contact.phone.slice(1)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm"
                >
                  WhatsApp
                </a>
              )}

          </div>

        </section>

        <section className="rounded-2xl border border-white/10 bg-[#171819] p-6">

          <h2 className="mb-6 text-xl font-light text-[#d6c3a1]">
            Activo de interés
          </h2>

          <p className="text-xs tracking-wider text-white/40">
            {inquiry.category}
          </p>

          <h3 className="mt-2 text-2xl font-light">
            {inquiry.assetTitle}
          </h3>

          <p className="mt-4 text-sm text-white/60">
            Intención:{" "}
            {isInquiryIntent(inquiry.intent)
              ? INQUIRY_INTENT_LABELS[inquiry.intent]
              : inquiry.intent}
          </p>

          <p className="mt-2 text-sm text-white/60">
            Origen: {inquiry.source}
          </p>

          {inquiry.assetUrl?.startsWith(
            "https://privateestatesmexico.com/"
          ) && (
            <a
              href={inquiry.assetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block text-sm text-[#d6c3a1]"
            >
              Consultar activo ↗
            </a>
          )}

          <div className="mt-6 border-t border-white/10 pt-5">

            <p className="text-xs text-white/40">
              Mensaje original
            </p>

            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">
              {inquiry.message || "Sin mensaje adicional."}
            </p>

          </div>

        </section>

      </div>

      <div className="mt-5">

        <ConciergeInquiryEditor
          key={`${inquiry.id}:${inquiry.updatedAt.toISOString()}`}
          id={inquiry.id}
          initialStatus={inquiry.status}
          initialPriority={inquiry.priority}
          initialAssignee={inquiry.assignedUserId}
          initialFollowUp={
            inquiry.nextFollowUpAt?.toISOString() ?? null
          }
          initialUpdatedAt={
            inquiry.updatedAt.toISOString()
          }
          isAdmin={isAdmin}
          assignees={assignees}
        />

      </div>

      <section
        id="opportunities"
        className="mt-5 rounded-2xl border border-white/10 bg-[#171819] p-6"
      >

        <h2 className="mb-5 text-xl font-light text-[#d6c3a1]">
          Oportunidades comerciales
        </h2>

        {inquiry.opportunities.length === 100 && (
          <p className="mb-4 text-xs text-white/50">
            Se muestran hasta 100 oportunidades recientes.
          </p>
        )}

        <div className="space-y-3">

          {inquiry.opportunities.map((item) => (
            <ConciergeOpportunityForm
              key={`${item.id}:${item.updatedAt.toISOString()}`}
              inquiryId={inquiry.id}
              assetTitle={inquiry.assetTitle}
              opportunity={{
                id: item.id,
                title: item.title,
                stage: item.stage,
                estimatedValue:
                  item.estimatedValue?.toFixed(2) ?? null,
                currency: item.currency,
                probability: item.probability,
                expectedCloseAt:
                  item.expectedCloseAt?.toISOString() ?? null,
                notes: item.notes,
                lostReason: item.lostReason,
                updatedAt: item.updatedAt.toISOString(),
              }}
            />
          ))}

          <ConciergeOpportunityForm
            inquiryId={inquiry.id}
            assetTitle={inquiry.assetTitle}
          />

        </div>

      </section>

      <div className="mt-5">
        <ConciergeActivityForm inquiryId={inquiry.id} />
      </div>

      <section className="mt-5 rounded-2xl border border-white/10 bg-[#171819] p-6">

        <h2 className="mb-6 text-xl font-light text-[#d6c3a1]">
          Historial comercial
        </h2>

        {inquiry.activities.length === 0 ? (
          <p className="text-sm text-white/40">
            No hay actividades registradas.
          </p>
        ) : (
          <div className="space-y-5">

            {inquiry.activities.map((activity) => (
              <article
                key={activity.id}
                className="border-l border-[#d6c3a1]/30 pl-5"
              >

                <p className="text-xs text-white/40">
                  {formatDate(activity.createdAt)}
                </p>

                <h3 className="mt-2 text-sm font-medium">
                  {activity.subject || activity.type}
                </h3>

                {activity.scheduledAt && (
                  <div className="mt-2 text-xs text-white/50">
                    Programada: {formatDate(activity.scheduledAt)}

                    {activity.completedAt ? (
                      <p className="mt-1 text-[#d6c3a1]">
                        Completada: {formatDate(activity.completedAt)}
                      </p>
                    ) : (
                      <ConciergeCompleteActivity id={activity.id} />
                    )}
                  </div>
                )}

                {activity.body && (
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/60">
                    {activity.body}
                  </p>
                )}

              </article>
            ))}

          </div>
        )}

      </section>

    </main>
  );
}
