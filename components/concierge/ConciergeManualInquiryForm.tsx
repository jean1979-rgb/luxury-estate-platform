"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  CONCIERGE_CATEGORIES,
  CONCIERGE_PRIORITIES,
  INQUIRY_SOURCES,
  INQUIRY_INTENTS,
  INQUIRY_INTENT_LABELS,
  isConciergeCategory,
  isInquirySource,
  isInquiryIntent,
  isConciergePriority,
  type ConciergeCategory,
  type InquirySource,
  type InquiryIntent,
  type ConciergePriority,
} from "@/lib/concierge/config";

import { MODULE_LABELS } from "@/lib/modules/config";

type Asset = {
  id: string;
  title: string;
  location: string | null;
  suggestedAssigneeId: string | null;
};

type Assignee = {
  id: string;
  label: string;
  role: string;
};

type Options = {
  category: ConciergeCategory;
  page: number;
  hasMore: boolean;
  assets: Asset[];
  assignees: Assignee[];
};

const SOURCE_LABELS: Record<InquirySource, string> = {
  WEBSITE: "Sitio web",
  WHATSAPP: "WhatsApp",
  EMAIL: "Correo electrónico",
  PHONE: "Llamada telefónica",
  REFERRAL: "Recomendación",
  MANUAL: "Registro manual",
};

const PRIORITY_LABELS: Record<ConciergePriority, string> = {
  LOW: "Baja",
  NORMAL: "Normal",
  HIGH: "Alta",
  URGENT: "Urgente",
};

const fieldClass =
  "w-full rounded-lg border border-white/15 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-[#C6A66B] disabled:opacity-50";

const panelClass =
  "rounded-xl border border-white/10 bg-white/[0.025] p-5 sm:p-6";

export default function ConciergeManualInquiryForm() {
  const router = useRouter();

  const [category, setCategory] =
    useState<ConciergeCategory>("REAL_ESTATE");

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);

  const [options, setOptions] =
    useState<Options | null>(null);

  const [selected, setSelected] =
    useState<Asset | null>(null);

  const [assignment, setAssignment] =
    useState("AUTO");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  const [source, setSource] =
    useState<InquirySource>("MANUAL");

  const [intent, setIntent] =
    useState<InquiryIntent>("INFORMATION");

  const [priority, setPriority] =
    useState<ConciergePriority>("NORMAL");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");

  const submitting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const params = new URLSearchParams({
          category,
          q: query,
          page: String(page),
        });

        const response = await fetch(
          "/api/concierge/inquiries/manual/options?" +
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
          data.category !== category ||
          data.page !== page ||
          !Array.isArray(data.assets) ||
          !Array.isArray(data.assignees) ||
          typeof data.hasMore !== "boolean"
        ) {
          throw new Error(
            data.message ||
            "No fue posible consultar el inventario."
          );
        }

        if (controller.signal.aborted) return;

        setOptions(data);
        setLoadError("");

      } catch (error) {
        if (controller.signal.aborted) return;

        setOptions(null);
        setLoadError(
          error instanceof Error
            ? error.message
            : "Error al consultar inventario."
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();

  }, [category, query, page, revision]);

  const availableOptions =
    !loading && options?.category === category
      ? options
      : null;

  const suggestedAssignee =
    availableOptions?.assignees.find(
      user => user.id === selected?.suggestedAssigneeId
    );

  const assignmentValid =
    assignment === "AUTO" ||
    assignment === "NONE" ||
    Boolean(
      availableOptions?.assignees.some(
        user => user.id === assignment
      )
    );

  const canSubmit =
    !saving &&
    !loading &&
    !loadError &&
    !!availableOptions &&
    !!selected &&
    assignmentValid &&
    fullName.trim().length >= 2 &&
    Boolean(email.trim() || phone.trim());

  function changeCategory(value: string) {
    if (!isConciergeCategory(value)) return;
    if (value === category) return;

    setCategory(value);
    setSearch("");
    setQuery("");
    setPage(1);
    setSelected(null);
    setAssignment("AUTO");
    setOptions(null);
    setLoadError("");
    setSaveError("");
    setLoading(true);
  }

  function searchAssets() {
    setQuery(search.trim());
    setPage(1);
    setLoading(true);
    setLoadError("");
    setRevision(value => value + 1);
  }

  function changePage(value: number) {
    if (value < 1 || value > 10000) return;

    setLoading(true);
    setPage(value);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit || !selected || submitting.current) {
      return;
    }

    submitting.current = true;
    setSaving(true);
    setSaveError("");

    let registered = false;

    try {
      const response = await fetch(
        "/api/concierge/inquiries/manual",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            category,
            assetId: selected.id,
            fullName: fullName.trim(),
            email: email.trim() || null,
            phone: phone.trim() || null,
            source,
            intent,
            priority,
            message: message.trim() || null,
            ...(assignment === "AUTO"
              ? {}
              : {
                  assignedUserId:
                    assignment === "NONE"
                      ? null
                      : assignment,
                }),
          }),
        }
      );

      const data = await response.json();

      if (
        !response.ok ||
        data.ok !== true ||
        typeof data.inquiryId !== "string" ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(data.inquiryId)
      ) {
        throw new Error(
          data.message ||
          "No fue posible registrar la solicitud."
        );
      }

      registered = true;

      router.push(
        "/admin/concierge/" +
          encodeURIComponent(data.inquiryId)
      );

    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "Error al registrar la solicitud."
      );

    } finally {
      if (!registered) {
        submitting.current = false;
        setSaving(false);
      }
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 text-white sm:p-8">
      <header className="space-y-3">
        <Link
          href="/admin/concierge"
          className="text-sm text-[#C6A66B] hover:underline"
        >
          Volver a State Concierge
        </Link>

        <p className="text-xs uppercase tracking-[0.25em] text-[#C6A66B]">
          State Concierge
        </p>

        <h1 className="text-3xl font-semibold">
          Nueva solicitud comercial
        </h1>

        <p className="text-sm text-white/50">
          Registra un prospecto y vincúlalo con un activo del inventario.
        </p>
      </header>

      <form onSubmit={submit} className="space-y-6">
        <fieldset disabled={saving} className="space-y-6">
          <section className={panelClass}>
            <h2 className="mb-4 text-lg font-medium">
              01. Activo de interés
            </h2>

            <label className="block space-y-2 text-sm">
              <span>Categoría</span>
              <select
                className={fieldClass}
                value={category}
                onChange={event =>
                  changeCategory(event.target.value)
                }
              >
                {CONCIERGE_CATEGORIES.map(item => (
                  <option key={item} value={item}>
                    {MODULE_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                className={fieldClass}
                aria-label="Buscar activo"
                placeholder="Buscar por nombre o ubicación"
                maxLength={120}
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
                onKeyDown={event => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    searchAssets();
                  }
                }}
              />

              <button
                type="button"
                onClick={searchAssets}
                className="rounded-lg border border-[#C6A66B]/40 px-5 py-3 text-sm text-[#C6A66B]"
              >
                Buscar
              </button>
            </div>

            {loading && (
              <p role="status" className="mt-4 text-sm text-white/50">
                Consultando inventario...
              </p>
            )}

            {loadError && (
              <div role="alert" className="mt-4 text-sm text-red-300">
                {loadError}
                <button
                  type="button"
                  onClick={searchAssets}
                  className="ml-3 underline"
                >
                  Reintentar
                </button>
              </div>
            )}

            {availableOptions && (
              <>
                <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
                  {availableOptions.assets.length === 0 && (
                    <p className="py-4 text-sm text-white/50">
                      No hay activos publicados para esta búsqueda.
                    </p>
                  )}

                  {availableOptions.assets.map(asset => (
                    <button
                      type="button"
                      key={asset.id}
                      aria-pressed={selected?.id === asset.id}
                      onClick={() => {
                        setSelected(asset);
                        setAssignment("AUTO");
                        setSaveError("");
                      }}
                      className={
                        "block w-full rounded-lg border p-3 text-left " +
                        (selected?.id === asset.id
                          ? "border-[#C6A66B] bg-[#C6A66B]/10"
                          : "border-white/10 hover:border-white/30")
                      }
                    >
                      <span className="block text-sm font-medium">
                        {asset.title}
                      </span>

                      {asset.location && (
                        <span className="mt-1 block text-xs text-white/50">
                          {asset.location}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between text-sm">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => changePage(page - 1)}
                    className="text-[#C6A66B] disabled:opacity-30"
                  >
                    Anterior
                  </button>

                  <span className="text-white/50">
                    Página {page}
                  </span>

                  <button
                    type="button"
                    disabled={!availableOptions.hasMore || page >= 10000}
                    onClick={() => changePage(page + 1)}
                    className="text-[#C6A66B] disabled:opacity-30"
                  >
                    Siguiente
                  </button>
                </div>
              </>
            )}

            {selected && (
              <div className="mt-4 rounded-lg border border-[#C6A66B]/30 p-3">
                <p className="text-xs text-[#C6A66B]">
                  Activo seleccionado
                </p>

                <p className="mt-1 text-sm">
                  {selected.title}
                </p>

                <button
                  type="button"
                  className="mt-2 text-xs text-white/50 underline"
                  onClick={() => {
                    setSelected(null);
                    setAssignment("AUTO");
                  }}
                >
                  Quitar selección
                </button>
              </div>
            )}
          </section>

          <section className={panelClass}>
            <h2 className="mb-4 text-lg font-medium">
              02. Datos del prospecto
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 text-sm sm:col-span-2">
                <span>Nombre completo *</span>
                <input
                  className={fieldClass}
                  required
                  minLength={2}
                  maxLength={160}
                  autoComplete="name"
                  value={fullName}
                  onChange={event =>
                    setFullName(event.target.value)
                  }
                />
              </label>

              <label className="space-y-2 text-sm">
                <span>Correo electrónico</span>
                <input
                  className={fieldClass}
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={event =>
                    setEmail(event.target.value)
                  }
                />
              </label>

              <label className="space-y-2 text-sm">
                <span>Teléfono</span>
                <input
                  className={fieldClass}
                  type="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="+52..."
                  value={phone}
                  onChange={event =>
                    setPhone(event.target.value)
                  }
                />
              </label>
            </div>

            <p className="mt-3 text-xs text-white/50">
              Es obligatorio proporcionar correo o teléfono.
              Utiliza el código internacional del país.
            </p>
          </section>

          <section className={panelClass}>
            <h2 className="mb-4 text-lg font-medium">
              03. Configuración comercial
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 text-sm">
                <span>Origen</span>
                <select
                  className={fieldClass}
                  value={source}
                  onChange={event => {
                    const value = event.target.value;

                    if (
                      isInquirySource(value) &&
                      value !== "WEBSITE"
                    ) {
                      setSource(value);
                    }
                  }}
                >
                  {INQUIRY_SOURCES
                    .filter(item => item !== "WEBSITE")
                    .map(item => (
                      <option key={item} value={item}>
                        {SOURCE_LABELS[item]}
                      </option>
                    ))}
                </select>
              </label>

              <label className="space-y-2 text-sm">
                <span>Intención comercial</span>
                <select
                  className={fieldClass}
                  value={intent}
                  onChange={event => {
                    if (isInquiryIntent(event.target.value)) {
                      setIntent(event.target.value);
                    }
                  }}
                >
                  {INQUIRY_INTENTS.map(item => (
                    <option key={item} value={item}>
                      {INQUIRY_INTENT_LABELS[item]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm">
                <span>Prioridad</span>
                <select
                  className={fieldClass}
                  value={priority}
                  onChange={event => {
                    if (isConciergePriority(event.target.value)) {
                      setPriority(event.target.value);
                    }
                  }}
                >
                  {CONCIERGE_PRIORITIES.map(item => (
                    <option key={item} value={item}>
                      {PRIORITY_LABELS[item]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm">
                <span>Responsable comercial</span>
                <select
                  className={fieldClass}
                  disabled={!selected || !availableOptions}
                  value={assignment}
                  onChange={event =>
                    setAssignment(event.target.value)
                  }
                >
                  <option value="AUTO">
                    Automático
                  </option>

                  <option value="NONE">
                    Sin asignar
                  </option>

                  {availableOptions?.assignees.map(user => (
                    <option key={user.id} value={user.id}>
                      {user.label} - {user.role}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {selected && assignment === "AUTO" && (
              <p className="mt-3 text-xs text-white/50">
                Responsable sugerido:{" "}
                {suggestedAssignee?.label ||
                  "Sin responsable elegible"}
              </p>
            )}

            {!assignmentValid && (
              <p role="alert" className="mt-3 text-sm text-red-300">
                El responsable seleccionado ya no está disponible.
                Selecciona otro responsable.
              </p>
            )}

            <label className="mt-5 block space-y-2 text-sm">
              <span>Observaciones comerciales</span>

              <textarea
                className={fieldClass}
                rows={5}
                maxLength={3000}
                value={message}
                onChange={event =>
                  setMessage(event.target.value)
                }
              />

              <span className="block text-right text-xs text-white/40">
                {message.length}/3000
              </span>
            </label>
          </section>
        </fieldset>

        <p className="text-xs text-white/50">
          El registro manual no implica consentimiento para
          comunicaciones de marketing.
        </p>

        {saveError && (
          <div
            role="alert"
            className="rounded-lg border border-red-400/30 p-4 text-sm text-red-300"
          >
            {saveError}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          {!saving && (
            <Link
              href="/admin/concierge"
              className="rounded-lg border border-white/15 px-6 py-3 text-center text-sm"
            >
              Cancelar
            </Link>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-lg bg-[#C6A66B] px-6 py-3 text-sm font-semibold text-black disabled:opacity-40"
          >
            {saving
              ? "Registrando solicitud..."
              : "Registrar solicitud comercial"}
          </button>
        </div>
      </form>
    </main>
  );
}
