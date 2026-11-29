"use client";

import { useEffect, useState } from "react";

import {
  MODULE_CATEGORIES,
  MODULE_LABELS,
  MODULE_STATUS_LABELS,
  isModuleCategory,
  isModuleAccessStatus,
  type ModuleCategory,
  type ModuleAccessStatus,
} from "@/lib/modules/config";

type RequestStatus =
  | ModuleAccessStatus
  | "NOT_REQUESTED"
  | "UNAVAILABLE";

type ModuleItem = {
  category: ModuleCategory;
  status: RequestStatus;
  canRequest: boolean;
  canPublish: boolean;
  reviewMessage: string | null;
};

function parseModules(value: unknown): ModuleItem[] {
  if (!Array.isArray(value)) {
    throw new Error("Respuesta de módulos no válida.");
  }

  const items = value.filter(
    (item): item is ModuleItem =>
      item !== null &&
      typeof item === "object" &&
      isModuleCategory(item.category) &&
      (
        isModuleAccessStatus(item.status) ||
        item.status === "NOT_REQUESTED" ||
        item.status === "UNAVAILABLE"
      ) &&
      typeof item.canRequest === "boolean" &&
      typeof item.canPublish === "boolean" &&
      (
        item.reviewMessage === null ||
        typeof item.reviewMessage === "string"
      )
  );

  if (
    items.length !== MODULE_CATEGORIES.length ||
    new Set(items.map(item => item.category)).size !==
      MODULE_CATEGORIES.length
  ) {
    throw new Error("No se recibieron todos los módulos.");
  }

  return MODULE_CATEGORIES.map(category =>
    items.find(item => item.category === category)!
  );
}

function statusLabel(status: RequestStatus) {
  if (status === "NOT_REQUESTED") {
    return "Disponible para solicitar";
  }

  if (status === "UNAVAILABLE") {
    return "No disponible";
  }

  return MODULE_STATUS_LABELS[status];
}

function statusStyle(status: RequestStatus) {
  switch (status) {
    case "ACTIVE":
      return "border-emerald-500/25 text-emerald-300";
    case "PENDING":
      return "border-amber-500/25 text-amber-300";
    case "REJECTED":
    case "SUSPENDED":
    case "REVOKED":
      return "border-red-500/25 text-red-300";
    default:
      return "border-white/15 text-white/55";
  }
}

export default function BrokerModuleRequests() {
  const [items, setItems] = useState<ModuleItem[]>([]);
  const [selected, setSelected] =
    useState<ModuleCategory[]>([]);

  const [requestMessage, setRequestMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch("/api/broker/modules", {
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(
            data.message || "No se pudieron consultar los módulos."
          );
        }

        const next = parseModules(data.modules);

        if (controller.signal.aborted) return;

        setItems(next);

        setSelected(previous =>
          previous.filter(category =>
            next.some(item =>
              item.category === category &&
              item.canRequest &&
              item.status === "NOT_REQUESTED"
            )
          )
        );
      } catch (err) {
        if (controller.signal.aborted) return;

        setItems([]);
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron consultar los módulos."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [revision]);

  const available = items.filter(item =>
    item.canRequest &&
    item.status === "NOT_REQUESTED"
  );

  function reload() {
    setLoading(true);
    setError("");
    setRevision(value => value + 1);
  }

  function toggle(category: ModuleCategory) {
    if (
      saving ||
      loading ||
      !available.some(item => item.category === category)
    ) return;

    setSelected(previous =>
      previous.includes(category)
        ? previous.filter(item => item !== category)
        : [...previous, category]
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    if (
      saving ||
      loading ||
      !selected.length ||
      selected.some(category =>
        !available.some(item => item.category === category)
      )
    ) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/broker/modules", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          modules: selected,
          requestMessage,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        if (res.status === 409) reload();

        throw new Error(
          data.message || "No se pudo enviar la solicitud."
        );
      }

      setSelected([]);
      setRequestMessage("");

      setMessage(
        "Solicitud enviada. Los módulos permanecerán pendientes hasta su aprobación."
      );

      reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar la solicitud."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-[#C5A572]">
            Private Estates México
          </p>
          <h2 className="mt-2 text-2xl font-light">
            Mis módulos
          </h2>
          <p className="mt-2 text-sm text-white/55">
            Consulta tus autorizaciones y solicita nuevas categorías
            desde tu cuenta.
          </p>
        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading || saving}
          className="rounded-xl border border-white/15 px-4 py-2 text-xs text-white/70 disabled:opacity-40"
        >
          Actualizar estados
        </button>
      </div>

      {message && (
        <p role="status" className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-white/50">
          Consultando autorizaciones...
        </p>
      ) : items.length > 0 ? (
        <form onSubmit={submit} className="mt-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map(item => {
              const selectable =
                item.canRequest &&
                item.status === "NOT_REQUESTED";

              const checked =
                selected.includes(item.category);

              return (
                <div
                  key={item.category}
                  className={
                    "rounded-2xl border p-4 " +
                    (checked
                      ? "border-[#C5A572] bg-[#C5A572]/10"
                      : "border-white/10 bg-black/30")
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-medium">
                      {MODULE_LABELS[item.category]}
                    </h3>

                    {selectable && (
                      <input
                        type="checkbox"
                        aria-label={"Solicitar " + MODULE_LABELS[item.category]}
                        checked={checked}
                        disabled={saving || loading}
                        onChange={() => toggle(item.category)}
                        className="h-4 w-4 accent-[#C5A572]"
                      />
                    )}
                  </div>

                  <span className={
                    "mt-3 inline-block rounded-full border px-2.5 py-1 text-[11px] " +
                    statusStyle(item.status)
                  }>
                    {statusLabel(item.status)}
                  </span>

                  {item.status === "ACTIVE" && (
                    <p className="mt-3 text-xs text-white/50">
                      {item.canPublish
                        ? "Permiso modular de publicación autorizado."
                        : "Sin permiso modular de publicación."}
                    </p>
                  )}

                  {item.status === "PENDING" && (
                    <p className="mt-3 text-xs text-white/50">
                      En espera de revisión administrativa.
                    </p>
                  )}

                  {["REJECTED", "SUSPENDED", "REVOKED"].includes(item.status) && (
                    <p className="mt-3 text-xs text-white/50">
                      Contacta con administración para revisar
                      esta autorización.
                    </p>
                  )}

                  {item.reviewMessage && (
                    <p className="mt-3 whitespace-pre-wrap break-words text-xs text-white/65">
                      {item.reviewMessage}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {available.length > 0 ? (
            <div className="mt-6 border-t border-white/10 pt-6">
              <label className="grid gap-2">
                <span className="text-sm text-white/70">
                  Mensaje para administración (opcional)
                </span>

                <textarea
                  value={requestMessage}
                  onChange={event =>
                    setRequestMessage(event.target.value)
                  }
                  maxLength={1000}
                  rows={3}
                  disabled={saving}
                  placeholder="Cuéntanos qué categorías deseas incorporar."
                  className="rounded-xl border border-white/10 bg-black p-3 text-sm outline-none focus:border-[#C5A572]"
                />
              </label>

              <div className="mt-2 text-right text-xs text-white/35">
                {requestMessage.length}/1000
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-white/55">
                  {selected.length} de {available.length} módulos seleccionados
                </p>

                <button
                  type="submit"
                  disabled={saving || loading || selected.length === 0}
                  className="rounded-xl bg-[#C5A572] px-5 py-3 text-sm font-medium text-black disabled:opacity-40"
                >
                  {saving ? "Enviando..." : "Solicitar módulos"}
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-5 text-sm text-white/50">
              No tienes categorías nuevas disponibles para solicitar.
            </p>
          )}
        </form>
      ) : null}
    </section>
  );
}
