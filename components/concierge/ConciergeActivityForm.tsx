"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const types = [
  ["NOTE", "Nota interna"],
  ["CALL", "Llamada"],
  ["WHATSAPP", "WhatsApp"],
  ["EMAIL", "Correo electrónico"],
  ["MEETING", "Reunión"],
  ["FOLLOW_UP", "Seguimiento"],
];

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#101112] px-4 py-3 text-sm text-white";

export default function ConciergeActivityForm({
  inquiryId,
}: {
  inquiryId: string;
}) {
  const router = useRouter();

  const [type, setType] = useState("NOTE");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    if (busy) return;

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/concierge/inquiries/${encodeURIComponent(inquiryId)}/activities`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type,
            subject,
            body,
            scheduledAt:
              type !== "NOTE" && scheduledAt
                ? new Date(scheduledAt).toISOString()
                : null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message ||
          "No se pudo registrar la actividad."
        );
      }

      setSubject("");
      setBody("");
      setScheduledAt("");
      setMessage(result.message);

      router.refresh();

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error al registrar actividad."
      );

    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#171819] p-6">

      <h2 className="mb-6 text-xl font-light text-[#d6c3a1]">
        Registrar actividad
      </h2>

      <fieldset
        disabled={busy}
        className="grid gap-4 md:grid-cols-2"
      >

        <label className="text-sm text-white/60">
          Tipo de actividad

          <select
            className={inputClass}
            value={type}
            onChange={(event) => {
              setType(event.target.value);

              if (event.target.value === "NOTE") {
                setScheduledAt("");
              }
            }}
          >
            {types.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-white/60">
          Asunto

          <input
            className={inputClass}
            maxLength={160}
            value={subject}
            onChange={(event) =>
              setSubject(event.target.value)
            }
          />
        </label>

        <label className="text-sm text-white/60 md:col-span-2">
          Notas y detalles

          <textarea
            className={inputClass}
            rows={4}
            maxLength={5000}
            value={body}
            onChange={(event) =>
              setBody(event.target.value)
            }
          />
        </label>

        {type !== "NOTE" && (
          <label className="text-sm text-white/60 md:col-span-2">
            Programar actividad (hora local)

            <input
              type="datetime-local"
              className={inputClass}
              value={scheduledAt}
              onChange={(event) =>
                setScheduledAt(event.target.value)
              }
            />

            <span className="mt-2 block text-xs text-white/40">
              Sin fecha se registra como actividad realizada.
              Los seguimientos requieren fecha.
            </span>
          </label>
        )}

      </fieldset>

      <button
        type="button"
        onClick={save}
        disabled={
          busy ||
          !subject.trim() ||
          (type === "FOLLOW_UP" && !scheduledAt)
        }
        className="mt-5 rounded-xl bg-[#d6c3a1] px-6 py-3 text-sm font-medium text-black disabled:opacity-40"
      >
        {busy
          ? "Guardando..."
          : "Registrar actividad"}
      </button>

      {message && (
        <p role="status" className="mt-4 text-sm text-white/60">
          {message}
        </p>
      )}

    </section>
  );
}
