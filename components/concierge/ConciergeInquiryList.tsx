"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  CONCIERGE_CATEGORIES,
  CONCIERGE_PRIORITIES,
  INQUIRY_STATUSES,
  INQUIRY_SOURCES,
  INQUIRY_INTENTS,
  INQUIRY_STATUS_LABELS,
  INQUIRY_INTENT_LABELS,
  isInquiryStatus,
  isInquiryIntent,
} from "@/lib/concierge/config";

import { MODULE_LABELS } from "@/lib/modules/config";

type Filters = {
  q: string;
  category: string;
  status: string;
  priority: string;
  source: string;
  intent: string;
  assignee: string;
  followUp: string;
  sort: string;
  page: number;
};

type Assignee = {
  id: string;
  name: string | null;
  role: string;
  status: string;
};

type AssigneeOption = {
  id: string;
  label: string;
  status: string;
  count: number;
};

type Inquiry = {
  id: string;
  category: string;
  assetTitle: string;
  status: string;
  priority: string;
  source: string;
  intent: string;
  assignedUserId: string | null;
  nextFollowUpAt: string | null;
  lastContactAt: string | null;
  createdAt: string;
  updatedAt: string;
  contact: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
  };
  assignee: Assignee | null;
};

type Result = {
  ok: true;
  isAdmin: boolean;
  authorizedCategories: string[];
  generatedAt: string;
  filters: Filters;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasPrevious: boolean;
    hasNext: boolean;
  };
  inquiries: Inquiry[];
};

const DEFAULT_FILTERS: Filters = {
  q: "",
  category: "",
  status: "",
  priority: "",
  source: "",
  intent: "",
  assignee: "",
  followUp: "",
  sort: "NEWEST",
  page: 1,
};

const PRIORITY_LABELS: Record<string, string> = {
  LOW: "Baja",
  NORMAL: "Normal",
  HIGH: "Alta",
  URGENT: "Urgente",
};

const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: "Sitio web",
  WHATSAPP: "WhatsApp",
  EMAIL: "Correo",
  PHONE: "Telefono",
  REFERRAL: "Recomendacion",
  MANUAL: "Manual",
};

const fieldClass =
  "w-full rounded-lg border border-white/15 bg-[#171819] px-3 py-3 text-sm text-white outline-none focus:border-[#d6c3a1] disabled:opacity-50";

const buttonClass =
  "rounded-lg border border-[#d6c3a1]/30 px-4 py-3 text-sm text-[#d6c3a1] disabled:opacity-30";

const dateFormatter = new Intl.DateTimeFormat(
  "es-MX",
  {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  }
);

function formatDate(value: string | null) {
  if (!value) return "Sin programar";

  const date = new Date(value);

  return Number.isFinite(date.getTime())
    ? dateFormatter.format(date)
    : "Fecha no disponible";
}

function categoryLabel(value: string) {
  const labels: Record<string, string> = MODULE_LABELS;

  return labels[value] ?? value;
}

function priorityClass(value: string) {
  if (value === "URGENT") {
    return "text-red-300";
  }

  if (value === "HIGH") {
    return "text-amber-300";
  }

  return "text-white/70";
}

function assigneeLabel(item: Inquiry) {
  if (!item.assignedUserId) {
    return "Sin responsable";
  }

  if (!item.assignee) {
    return "Responsable historico " +
      item.assignedUserId.slice(-8);
  }

  return item.assignee.name?.trim() ||
    "Usuario " + item.assignee.id.slice(-8);
}

function FilterField({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: {
    value: string;
    label: string;
  }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="block space-y-2 text-xs text-white/60">
      <span>{label}</span>

      <select
        className={fieldClass}
        value={value}
        disabled={disabled}
        onChange={event =>
          onChange(event.target.value)
        }
      >
        {options.map(option => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ConciergeInquiryList({
  isAdmin,
  authorizedCategories,
}: {
  isAdmin: boolean;
  authorizedCategories: readonly string[];
}) {
  const basePath = isAdmin
    ? "/admin/concierge"
    : "/broker/concierge";

  const [draft, setDraft] =
    useState<Filters>({ ...DEFAULT_FILTERS });

  const [filters, setFilters] =
    useState<Filters>({ ...DEFAULT_FILTERS });

  const [result, setResult] =
    useState<Result | null>(null);

  const [assignees, setAssignees] =
    useState<AssigneeOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] =
    useState(isAdmin);

  const [error, setError] = useState("");
  const [optionsError, setOptionsError] =
    useState("");

  const [revision, setRevision] = useState(0);
  const [optionsRevision, setOptionsRevision] =
    useState(0);

  const categoryOptions =
    CONCIERGE_CATEGORIES.filter(
      category =>
        isAdmin ||
        authorizedCategories.includes(category)
    );

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const params = new URLSearchParams();

        for (const [key, value] of Object.entries(filters)) {
          if (value !== "") {
            params.set(key, String(value));
          }
        }

        const response = await fetch(
          "/api/concierge/inquiries/list?" +
            params.toString(),
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (
          !response.ok ||
          data.ok !== true ||
          data.isAdmin !== isAdmin ||
          !Array.isArray(data.inquiries) ||
          !Array.isArray(data.authorizedCategories) ||
          !data.pagination ||
          !Number.isSafeInteger(data.pagination.page) ||
          !Number.isSafeInteger(data.pagination.total) ||
          !Number.isSafeInteger(data.pagination.totalPages)
        ) {
          throw new Error(
            data.message ||
            "No fue posible consultar las solicitudes."
          );
        }

        if (controller.signal.aborted) return;

        setResult(data);
        setError("");

      } catch (error) {
        if (controller.signal.aborted) return;

        setResult(null);
        setError(
          error instanceof Error
            ? error.message
            : "Error al consultar las solicitudes."
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();

  }, [filters, revision, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;

    const controller = new AbortController();

    async function loadOptions() {
      try {
        const params = new URLSearchParams();

        if (draft.category) {
          params.set("category", draft.category);
        }

        const response = await fetch(
          "/api/concierge/inquiries/list/options?" +
            params.toString(),
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (
          !response.ok ||
          data.ok !== true ||
          data.category !== draft.category ||
          !Array.isArray(data.assignees)
        ) {
          throw new Error(
            data.message ||
            "No fue posible consultar responsables."
          );
        }

        if (controller.signal.aborted) return;

        setAssignees(data.assignees);
        setOptionsError("");

      } catch (error) {
        if (controller.signal.aborted) return;

        setAssignees([]);
        setOptionsError(
          error instanceof Error
            ? error.message
            : "Error al consultar responsables."
        );

      } finally {
        if (!controller.signal.aborted) {
          setOptionsLoading(false);
        }
      }
    }

    void loadOptions();

    return () => controller.abort();

  }, [isAdmin, draft.category, optionsRevision]);

  function changeFilter(
    key: keyof Omit<Filters, "page">,
    value: string
  ) {
    if (key === "category") {
      if (value === draft.category) return;

      setDraft(previous => ({
        ...previous,
        category: value,
        assignee: "",
        page: 1,
      }));

      if (isAdmin) {
        setAssignees([]);
        setOptionsLoading(true);
        setOptionsError("");
      }

      return;
    }

    setDraft(previous => ({
      ...previous,
      [key]: value,
      page: 1,
    }));
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setResult(null);

    setFilters({
      ...draft,
      q: draft.q.trim(),
      assignee: isAdmin ? draft.assignee : "",
      page: 1,
    });
  }

  function clearFilters() {
    if (isAdmin && draft.category) {
      setAssignees([]);
      setOptionsLoading(true);
      setOptionsError("");
    }

    setDraft({ ...DEFAULT_FILTERS });
    setFilters({ ...DEFAULT_FILTERS });
    setLoading(true);
    setResult(null);
    setError("");
  }

  function changePage(page: number) {
    if (page < 1 || page > 10000) return;

    setLoading(true);
    setResult(null);
    setError("");

    setFilters(previous => ({
      ...previous,
      page,
    }));
  }

  function refresh() {
    setLoading(true);
    setResult(null);
    setError("");
    setRevision(value => value + 1);
  }

  const hasPendingFilters = (
    Object.keys(draft) as (keyof Filters)[]
  ).some(
    key =>
      key !== "page" &&
      draft[key] !== filters[key]
  );

  const visibleResult = !loading ? result : null;

  const assigneeOptions = [
    { value: "", label: "Todos" },
    { value: "ASSIGNED", label: "Con responsable" },
    { value: "UNASSIGNED", label: "Sin responsable" },
    ...assignees.map(item => ({
      value: item.id,
      label:
        item.label +
        " (" + item.count + ")" +
        (item.status !== "ACTIVE"
          ? " - Historico"
          : ""),
    })),
  ];

  return (
    <main className="min-h-screen bg-[#101112] p-4 text-[#f5f1eb] md:p-10">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href={basePath}
              className="text-sm text-[#d6c3a1] hover:underline"
            >
              Volver a State Concierge
            </Link>

            <p className="mt-5 text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
              Private Estates Mexico
            </p>

            <h1 className="mt-3 text-3xl font-light md:text-4xl">
              Solicitudes comerciales
            </h1>

            <p className="mt-2 text-sm text-white/50">
              {isAdmin
                ? "Historial comercial global"
                : "Expedientes asignados a tu cuenta"}
            </p>
          </div>

          {isAdmin && (
            <Link
              href={basePath + "/new"}
              className="rounded-lg bg-[#d6c3a1] px-5 py-3 text-sm font-semibold text-black"
            >
              + Nueva solicitud
            </Link>
          )}
        </header>

        <form
          onSubmit={applyFilters}
          className="space-y-5 rounded-2xl border border-white/10 bg-[#171819] p-5"
        >
          <label className="block space-y-2 text-xs text-white/60">
            <span>Busqueda comercial</span>

            <input
              className={fieldClass}
              value={draft.q}
              maxLength={120}
              placeholder="Nombre, correo, telefono o activo"
              onChange={event =>
                changeFilter("q", event.target.value)
              }
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FilterField
              label="Categoria"
              value={draft.category}
              onChange={value =>
                changeFilter("category", value)
              }
              options={[
                { value: "", label: "Todas" },
                ...categoryOptions.map(value => ({
                  value,
                  label: categoryLabel(value),
                })),
              ]}
            />

            <FilterField
              label="Estado"
              value={draft.status}
              onChange={value =>
                changeFilter("status", value)
              }
              options={[
                { value: "", label: "Todos" },
                ...INQUIRY_STATUSES.map(value => ({
                  value,
                  label: INQUIRY_STATUS_LABELS[value],
                })),
              ]}
            />

            <FilterField
              label="Prioridad"
              value={draft.priority}
              onChange={value =>
                changeFilter("priority", value)
              }
              options={[
                { value: "", label: "Todas" },
                ...CONCIERGE_PRIORITIES.map(value => ({
                  value,
                  label: PRIORITY_LABELS[value],
                })),
              ]}
            />

            <FilterField
              label="Origen"
              value={draft.source}
              onChange={value =>
                changeFilter("source", value)
              }
              options={[
                { value: "", label: "Todos" },
                ...INQUIRY_SOURCES.map(value => ({
                  value,
                  label: SOURCE_LABELS[value],
                })),
              ]}
            />

            <FilterField
              label="Intencion"
              value={draft.intent}
              onChange={value =>
                changeFilter("intent", value)
              }
              options={[
                { value: "", label: "Todas" },
                ...INQUIRY_INTENTS.map(value => ({
                  value,
                  label: INQUIRY_INTENT_LABELS[value],
                })),
              ]}
            />

            {isAdmin && (
              <FilterField
                label="Responsable"
                value={draft.assignee}
                disabled={optionsLoading}
                onChange={value =>
                  changeFilter("assignee", value)
                }
                options={assigneeOptions}
              />
            )}

            <FilterField
              label="Seguimiento"
              value={draft.followUp}
              onChange={value =>
                changeFilter("followUp", value)
              }
              options={[
                { value: "", label: "Todos" },
                { value: "OVERDUE", label: "Vencidos" },
                { value: "UPCOMING", label: "Pendientes" },
                { value: "UNSCHEDULED", label: "Sin programar" },
              ]}
            />

            <FilterField
              label="Ordenar por"
              value={draft.sort}
              onChange={value =>
                changeFilter("sort", value)
              }
              options={[
                { value: "NEWEST", label: "Mas recientes" },
                { value: "OLDEST", label: "Mas antiguas" },
                { value: "UPDATED", label: "Ultima actualizacion" },
                { value: "FOLLOW_UP", label: "Proximo seguimiento" },
              ]}
            />
          </div>

          {isAdmin && optionsError && (
            <div role="alert" className="text-sm text-amber-300">
              {optionsError}

              <button
                type="button"
                className="ml-3 underline"
                onClick={() => {
                  setOptionsLoading(true);
                  setOptionsError("");
                  setOptionsRevision(value => value + 1);
                }}
              >
                Reintentar
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-lg bg-[#d6c3a1] px-5 py-3 text-sm font-semibold text-black"
            >
              Aplicar filtros
            </button>

            <button
              type="button"
              onClick={clearFilters}
              className={buttonClass}
            >
              Limpiar
            </button>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className={buttonClass}
            >
              Actualizar
            </button>

            {hasPendingFilters && (
              <span className="text-xs text-amber-300">
                Filtros pendientes de aplicar
              </span>
            )}
          </div>
        </form>

        {loading && (
          <div
            role="status"
            className="rounded-xl border border-white/10 p-12 text-center text-sm text-white/50"
          >
            Consultando solicitudes comerciales...
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/30 p-6 text-sm text-red-300"
          >
            <p>{error}</p>

            <button
              type="button"
              onClick={refresh}
              className="mt-3 underline"
            >
              Reintentar consulta
            </button>
          </div>
        )}

        {visibleResult && (
          <section className="rounded-2xl border border-white/10 bg-[#171819]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
              <div>
                <p className="text-lg font-light">
                  {visibleResult.pagination.total.toLocaleString("es-MX")}
                  {" solicitudes"}
                </p>

                <p className="mt-1 text-xs text-white/40">
                  Pagina {visibleResult.pagination.page}
                  {" de "}
                  {visibleResult.pagination.totalPages}
                </p>
              </div>

              <p className="text-xs text-white/40">
                Actualizado: {formatDate(visibleResult.generatedAt)}
              </p>
            </div>

            {visibleResult.inquiries.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-lg font-light">
                  No hay solicitudes para esta consulta
                </p>

                <p className="mt-3 text-sm text-white/40">
                  Modifica los filtros para ampliar la busqueda.
                </p>

                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 text-sm text-[#d6c3a1] underline"
                >
                  Mostrar todas
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1150px] text-left text-sm">
                  <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/40">
                    <tr>
                      <th className="p-4">Prospecto</th>
                      <th className="p-4">Activo</th>
                      <th className="p-4">Estado</th>
                      <th className="p-4">Prioridad</th>
                      <th className="p-4">Origen</th>
                      {isAdmin && (
                        <th className="p-4">Responsable</th>
                      )}
                      <th className="p-4">Seguimiento</th>
                      <th className="p-4">Registro</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleResult.inquiries.map(item => {
                      const overdue =
                        item.nextFollowUpAt !== null &&
                        new Date(item.nextFollowUpAt).getTime() <
                          new Date(visibleResult.generatedAt).getTime() &&
                        !["CLOSED", "CONVERTED"].includes(item.status);

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-white/5 align-top hover:bg-white/[0.025]"
                        >
                          <td className="p-4">
                            <Link
                              href={basePath + "/" + encodeURIComponent(item.id)}
                              className="font-medium text-[#d6c3a1] hover:underline"
                            >
                              {item.contact.fullName}
                            </Link>

                            {item.contact.email && (
                              <p className="mt-1 text-xs text-white/50">
                                {item.contact.email}
                              </p>
                            )}

                            {item.contact.phone && (
                              <p className="mt-1 text-xs text-white/50">
                                {item.contact.phone}
                              </p>
                            )}
                          </td>

                          <td className="p-4">
                            <p>{item.assetTitle}</p>

                            <p className="mt-1 text-xs text-[#d6c3a1]">
                              {categoryLabel(item.category)}
                            </p>
                          </td>

                          <td className="p-4">
                            <p>
                              {isInquiryStatus(item.status)
                                ? INQUIRY_STATUS_LABELS[item.status]
                                : item.status}
                            </p>

                            <p className="mt-1 text-xs text-white/40">
                              {isInquiryIntent(item.intent)
                                ? INQUIRY_INTENT_LABELS[item.intent]
                                : item.intent}
                            </p>
                          </td>

                          <td className={"p-4 " + priorityClass(item.priority)}>
                            {PRIORITY_LABELS[item.priority] ?? item.priority}
                          </td>

                          <td className="p-4 text-white/60">
                            {SOURCE_LABELS[item.source] ?? item.source}
                          </td>

                          {isAdmin && (
                            <td className="p-4">
                              <p>{assigneeLabel(item)}</p>

                              {item.assignedUserId &&
                                item.assignee?.status !== "ACTIVE" && (
                                  <p className="mt-1 text-xs text-amber-300">
                                    Responsable historico
                                  </p>
                                )}
                            </td>
                          )}

                          <td className={
                            "p-4 " +
                            (overdue
                              ? "text-red-300"
                              : "text-white/60")
                          }>
                            {formatDate(item.nextFollowUpAt)}

                            {overdue && (
                              <p className="mt-1 text-xs">
                                Vencido
                              </p>
                            )}
                          </td>

                          <td className="p-4 text-xs text-white/50">
                            {formatDate(item.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-4 p-5">
              <button
                type="button"
                className={buttonClass}
                disabled={!visibleResult.pagination.hasPrevious}
                onClick={() =>
                  changePage(visibleResult.pagination.page - 1)
                }
              >
                Anterior
              </button>

              <span className="text-xs text-white/50">
                {visibleResult.inquiries.length}
                {" expedientes en esta pagina"}
              </span>

              <button
                type="button"
                className={buttonClass}
                disabled={
                  !visibleResult.pagination.hasNext ||
                  visibleResult.pagination.page >= 10000
                }
                onClick={() =>
                  changePage(visibleResult.pagination.page + 1)
                }
              >
                Siguiente
              </button>
            </footer>
          </section>
        )}
      </div>
    </main>
  );
}
