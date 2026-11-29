"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_LABELS,
  CONCIERGE_PRIORITIES,
} from "@/lib/concierge/config";

type Props = {
  id: string;
  initialStatus: string;
  initialPriority: string;
  initialAssignee: string | null;
  initialFollowUp: string | null;
  initialUpdatedAt: string;
  isAdmin: boolean;
  assignees: Array<{
    id: string;
    email: string | null;
    role: string;
  }>;
};

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#101112] px-4 py-3 text-sm text-white";

const priorityLabels: Record<string, string> = {
  LOW: "Baja",
  NORMAL: "Normal",
  HIGH: "Alta",
  URGENT: "Urgente",
};

function localDate(value: string | null) {
  if (!value) return "";

  const date = new Date(value);

  return new Date(
    date.getTime() -
    date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 16);
}

export default function ConciergeInquiryEditor(
  props: Props
) {
  const router = useRouter();

  const [status, setStatus] =
    useState(props.initialStatus);

  const [priority, setPriority] =
    useState(props.initialPriority);

  const [assignee, setAssignee] =
    useState(props.initialAssignee ?? "");

  const [followUp, setFollowUp] =
    useState(() => localDate(props.initialFollowUp));

  const [version, setVersion] =
    useState(props.initialUpdatedAt);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    if (busy) return;

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/concierge/inquiries/${encodeURIComponent(props.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
            priority,
            updatedAt: version,
            ...(followUp !== localDate(props.initialFollowUp)
              ? {
                  nextFollowUpAt: followUp
                    ? new Date(followUp).toISOString()
                    : null,
                }
              : {}),
            ...(props.isAdmin &&
              (assignee || null) !==
                (props.initialAssignee || null)
              ? {
                  assignedUserId: assignee || null,
                }
              : {}),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message ||
          "No se pudo guardar el expediente."
        );
      }

      setVersion(result.updatedAt);
      setMessage(result.message);
      router.refresh();

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error al guardar."
      );

    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#171819] p-6">

      <h2 className="mb-6 text-xl font-light text-[#d6c3a1]">
        Gestión comercial
      </h2>

      <fieldset
        disabled={busy}
        className="grid gap-5 md:grid-cols-2"
      >

        <label className="text-sm text-white/60">
          Estado

          <select
            className={inputClass}
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
          >
            {INQUIRY_STATUSES.map((item) => (
              <option key={item} value={item}>
                {INQUIRY_STATUS_LABELS[item]}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-white/60">
          Prioridad

          <select
            className={inputClass}
            value={priority}
            onChange={(event) =>
              setPriority(event.target.value)
            }
          >
            {CONCIERGE_PRIORITIES.map((item) => (
              <option key={item} value={item}>
                {priorityLabels[item]}
              </option>
            ))}
          </select>
        </label>

        {props.isAdmin && (
          <label className="text-sm text-white/60">
            Responsable

            <select
              className={inputClass}
              value={assignee}
              onChange={(event) =>
                setAssignee(event.target.value)
              }
            >
              <option value="">Sin responsable</option>

              {assignee &&
                !props.assignees.some(
                  (item) => item.id === assignee
                ) && (
                  <option value={assignee}>
                    Responsable no disponible
                  </option>
                )}

              {props.assignees.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item.email ?? item.id} — {item.role}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="text-sm text-white/60">
          Programar seguimiento manual (hora local)

          <input
            type="datetime-local"
            className={inputClass}
            value={followUp}
            onChange={(event) =>
              setFollowUp(event.target.value)
            }
          />
          <span className="mt-2 block text-xs text-white/40">
            Se conserva cualquier otra actividad pendiente.
            El próximo seguimiento será la fecha pendiente más cercana.
          </span>
        </label>

      </fieldset>

      <button
        type="button"
        disabled={busy}
        onClick={save}
        className="mt-6 rounded-xl bg-[#d6c3a1] px-6 py-3 text-sm font-medium text-black disabled:opacity-50"
      >
        {busy ? "Guardando..." : "Guardar cambios"}
      </button>

      {message && (
        <p
          role="status"
          className="mt-4 text-sm text-white/70"
        >
          {message}
        </p>
      )}

    </section>
  );
}
