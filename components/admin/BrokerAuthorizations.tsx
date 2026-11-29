"use client";

import { useEffect, useState } from "react";
import {
  MODULE_CATEGORIES,
  MODULE_LABELS,
  MODULE_ACCESS_STATUSES,
  MODULE_STATUS_LABELS,
  isModuleAccessStatus,
  type ModuleAccessStatus,
} from "@/lib/modules/config";

type ModuleRow = {
  id: string;
  category: string;
  status: string;
  canPublish: boolean;
  reviewMessage: string | null;
  requestMessage: string | null;
  reviewedAt: string | null;
  updatedAt: string;
};

type Account = {
  id: string;
  name: string;
  emailVerified: string | null;
  status: string;
  updatedAt: string;
  moduleAccesses: ModuleRow[];
};

type ModuleDraft = {
  status: ModuleAccessStatus;
  canPublish: boolean;
  reviewMessage: string;
};

const accountLabels: Record<string, string> = {
  PENDING: "Pendiente",
  ACTIVE: "Activa",
  SUSPENDED: "Suspendida",
  REJECTED: "Rechazada",
  REVOKED: "Revocada",
};

const selectClass =
  "mt-2 block w-full rounded-lg border border-neutral-700 bg-neutral-950 p-3 text-sm";

const buttonClass =
  "rounded-lg border border-[#C5A572]/50 px-4 py-2 text-sm text-[#C5A572] disabled:opacity-40";

export default function BrokerAuthorizations({
  brokerId,
}: {
  brokerId: string;
}) {
  const [account, setAccount] = useState<Account | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ModuleDraft>>({});
  const [accountStatus, setAccountStatus] = useState("PENDING");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);

  const endpoint =
    `/api/admin/brokers/${encodeURIComponent(brokerId)}/authorizations`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(endpoint, {
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok || !data.user) {
          throw new Error(
            data.message || "No fue posible consultar autorizaciones."
          );
        }

        if (controller.signal.aborted) return;

        const user: Account = data.user;
        const nextDrafts: Record<string, ModuleDraft> = {};

        for (const row of user.moduleAccesses) {
          if (isModuleAccessStatus(row.status)) {
            nextDrafts[row.category] = {
              status: row.status,
              canPublish: row.canPublish,
              reviewMessage: row.reviewMessage || "",
            };
          }
        }

        setAccount(user);
        setAccountStatus(user.status);
        setDrafts(nextDrafts);
        setError("");
      } catch (err) {
        if (controller.signal.aborted) return;

        setAccount(null);
        setError(
          err instanceof Error
            ? err.message
            : "Error de consulta."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [endpoint, revision]);

  function refresh() {
    setLoading(true);
    setError("");
    setRevision(value => value + 1);
  }

  async function save(input: Record<string, unknown>) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "No fue posible guardar."
        );
      }

      setMessage("Autorizacion actualizada correctamente.");
      refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error de actualizacion."
      );
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(
    category: string,
    patch: Partial<ModuleDraft>
  ) {
    setDrafts(previous => {
      const current = previous[category];

      if (!current) return previous;

      const next = { ...current, ...patch };

      if (next.status !== "ACTIVE") {
        next.canPublish = false;
      }

      return {
        ...previous,
        [category]: next,
      };
    });
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-neutral-800 p-5">
        Consultando autorizaciones...
      </section>
    );
  }

  if (!account) {
    return (
      <section className="rounded-xl border border-red-900 p-5">
        <p role="alert">{error}</p>
        <button
          type="button"
          onClick={refresh}
          className={buttonClass}
        >
          Reintentar
        </button>
      </section>
    );
  }

  const activeCount = account.moduleAccesses.filter(
    item =>
      item.status === "ACTIVE" &&
      MODULE_CATEGORIES.some(category => category === item.category)
  ).length;

  const activationBlocked =
    accountStatus === "ACTIVE" &&
    (!account.emailVerified || activeCount === 0);

  return (
    <section className="space-y-6 rounded-xl border border-[#C5A572]/30 bg-neutral-950 p-4 text-neutral-100 md:p-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-[#C5A572]">
          Private Estates Mexico
        </p>

        <h2 className="mt-2 text-xl font-semibold">
          Cuenta y autorizaciones
        </h2>

        <p className="mt-2 text-sm text-neutral-400">
          Control individual de acceso y publicacion por modulo.
        </p>
      </header>

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-emerald-400">
          {message}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-neutral-800 p-4">
          <p className="text-xs text-neutral-500">Cuenta</p>
          <p className="mt-2 font-medium">
            {accountLabels[account.status] || account.status}
          </p>
        </div>

        <div className="rounded-lg border border-neutral-800 p-4">
          <p className="text-xs text-neutral-500">Correo</p>
          <p className={
            account.emailVerified
              ? "mt-2 text-emerald-400"
              : "mt-2 text-amber-400"
          }>
            {account.emailVerified ? "Verificado" : "Sin verificar"}
          </p>
        </div>

        <div className="rounded-lg border border-neutral-800 p-4">
          <p className="text-xs text-neutral-500">
            Modulos autorizados
          </p>
          <p className="mt-2 text-xl">
            {activeCount} / {MODULE_CATEGORIES.length}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-neutral-800 p-4">
        <label className="text-sm text-neutral-300">
          Estado general de la cuenta

          <select
            value={accountStatus}
            disabled={busy}
            onChange={event => setAccountStatus(event.target.value)}
            className={selectClass}
          >
            {Object.entries(accountLabels).map(([status, label]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {activationBlocked && (
          <p className="mt-3 text-xs text-amber-400">
            Para activar la cuenta, verifica el correo y autoriza al menos un modulo.
          </p>
        )}

        <button
          type="button"
          disabled={
            busy ||
            activationBlocked ||
            accountStatus === account.status
          }
          onClick={() => {
            if (!window.confirm("Confirmar cambio de estado de cuenta?")) {
              return;
            }

            void save({
              action: "REVIEW_ACCOUNT",
              status: accountStatus,
              expectedUpdatedAt: account.updatedAt,
            });
          }}
          className={"mt-4 " + buttonClass}
        >
          Guardar estado de cuenta
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {MODULE_CATEGORIES.map(category => {
          const row = account.moduleAccesses.find(
            item => item.category === category
          );

          const draft = drafts[category];

          return (
            <article
              key={category}
              className="space-y-4 rounded-xl border border-neutral-800 bg-neutral-900 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">
                  {MODULE_LABELS[category]}
                </h3>

                <span className="rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300">
                  {row
                    ? isModuleAccessStatus(row.status)
                      ? MODULE_STATUS_LABELS[row.status]
                      : row.status
                    : "No solicitado"}
                </span>
              </div>

              {row && draft ? (
                <>
                  {row.requestMessage && (
                    <p className="text-xs text-neutral-400">
                      Solicitud: {row.requestMessage}
                    </p>
                  )}

                  <label className="block text-sm">
                    Autorizacion

                    <select
                      value={draft.status}
                      disabled={busy}
                      onChange={event => {
                        const status = event.target.value;

                        if (isModuleAccessStatus(status)) {
                          updateDraft(category, { status });
                        }
                      }}
                      className={selectClass}
                    >
                      {MODULE_ACCESS_STATUSES.map(status => (
                        <option key={status} value={status}>
                          {MODULE_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.canPublish}
                      disabled={busy || draft.status !== "ACTIVE"}
                      onChange={event => updateDraft(category, {
                        canPublish: event.target.checked,
                      })}
                    />
                    Permiso individual de publicacion
                  </label>

                  <label className="block text-sm">
                    Comentario administrativo

                    <textarea
                      value={draft.reviewMessage}
                      maxLength={1000}
                      disabled={busy}
                      rows={2}
                      onChange={event => updateDraft(category, {
                        reviewMessage: event.target.value,
                      })}
                      className={selectClass}
                    />
                  </label>

                  {row.reviewedAt && (
                    <p className="text-xs text-neutral-500">
                      Ultima revision: {
                        new Date(row.reviewedAt).toLocaleString("es-MX")
                      }
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={
                      busy ||
                      (
                        draft.status === "ACTIVE" &&
                        (
                          !account.emailVerified ||
                          !["PENDING", "ACTIVE"].includes(account.status)
                        )
                      )
                    }
                    onClick={() => void save({
                      action: "REVIEW_MODULE",
                      category,
                      ...draft,
                      expectedUpdatedAt: row.updatedAt,
                    })}
                    className={buttonClass}
                  >
                    Guardar autorizacion
                  </button>
                </>
              ) : (
                <p className="text-sm text-neutral-500">
                  No existe una solicitud de acceso para este modulo.
                </p>
              )}
            </article>
          );
        })}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setMessage("");
          refresh();
        }}
        className="text-sm text-neutral-400"
      >
        Actualizar autorizaciones
      </button>
    </section>
  );
}
