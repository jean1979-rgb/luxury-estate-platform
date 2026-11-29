"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  MODULE_CATEGORIES,
  MODULE_LABELS,
  type ModuleCategory,
} from "@/lib/modules/config";

const labels = MODULE_LABELS;

const fields = [
  { key: "name", label: "Nombre completo", type: "text", autoComplete: "name" },
  { key: "email", label: "Correo electronico", type: "email", autoComplete: "email" },
  { key: "phone", label: "Telefono", type: "tel", autoComplete: "tel" },
  { key: "businessName", label: "Nombre comercial", type: "text", autoComplete: "organization" },
  { key: "city", label: "Ciudad", type: "text", autoComplete: "address-level2" },
  { key: "password", label: "Contrasena", type: "password", autoComplete: "new-password" },
] as const;

export default function RegisterBrokerForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    businessName: "",
    city: "",
    password: "",
  });

  const [modules, setModules] = useState<ModuleCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);
  const [verificationEmailSent, setVerificationEmailSent] =
    useState(false);

  function toggleModule(category: ModuleCategory) {
    setModules(current =>
      current.includes(category)
        ? current.filter(item => item !== category)
        : [...current, category]
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading || completed) return;

    setError("");

    if (!modules.length) {
      setError("Selecciona al menos un modulo.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/broker/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...form, modules }),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        setError(data.message || "No se pudo completar el registro.");
        return;
      }

      setForm(current => ({ ...current, password: "" }));
      setVerificationEmailSent(
        data.verificationEmailSent === true
      );
      setCompleted(true);
    } catch {
      setError(
        "No se pudo confirmar el registro. Revisa tu conexion y tu correo antes de intentarlo nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }

  if (completed) {
    return (
      <section
        className="space-y-5 rounded-2xl border border-[#b69a61]/30 bg-[#b69a61]/5 p-6"
        aria-live="polite"
      >
        <h2 className="text-2xl font-light text-[#d4bd8b]">
          Cuenta registrada
        </h2>

        <p className="text-sm leading-7 text-white/70">
          {verificationEmailSent
            ? "Revisa tu correo electrónico para verificar tu cuenta."
            : "Tu cuenta se creó correctamente, pero no pudimos confirmar el envío del correo. Solicita un nuevo enlace de verificación."}
          Los modulos solicitados requieren autorizacion administrativa.
        </p>

        <div className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-white/45">
            Modulos solicitados
          </p>

          {MODULE_CATEGORIES.filter(category =>
            modules.includes(category)
          ).map(category => (
            <div
              key={category}
              className="flex items-center justify-between gap-3 border-b border-white/10 py-2 text-sm"
            >
              <span>{labels[category]}</span>
              <span className="text-xs text-[#d4bd8b]">
                Pendiente
              </span>
            </div>
          ))}
        </div>

        <Link
          href="/broker/login"
          className="inline-block text-sm text-[#d4bd8b] underline underline-offset-4"
        >
          Ir al inicio de sesion
        </Link>

        <div>
          <Link
            href="/broker/resend-verification"
            className="text-sm text-[#d4bd8b] underline underline-offset-4"
          >
            ¿No recibiste el correo de verificación?
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <fieldset disabled={loading} className="grid gap-4 sm:grid-cols-2">
        {fields.map(field => (
          <div key={field.key}>
            <label
              htmlFor={`register-${field.key}`}
              className="mb-2 block text-xs text-white/65"
            >
              {field.label}
            </label>

            <input
              id={`register-${field.key}`}
              name={field.key}
              type={field.type}
              autoComplete={field.autoComplete}
              value={form[field.key]}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  [field.key]: event.target.value,
                }))
              }
              minLength={
                field.key === "password" ? 8 :
                field.key === "phone" ? 6 : undefined
              }
              required
              className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none transition focus:border-[#b69a61]"
            />
          </div>
        ))}
      </fieldset>

      <fieldset
        disabled={loading}
        className="space-y-4 border-t border-white/10 pt-6"
      >
        <legend className="sr-only">
          Seleccion de modulos
        </legend>

        <div>
          <h2 className="text-xl font-light">
            Selecciona tus modulos
          </h2>

          <p className="mt-2 text-sm leading-6 text-white/55">
            Elige uno, varios o todos los modulos
            en los que deseas operar.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {MODULE_CATEGORIES.map(category => {
            const checked = modules.includes(category);

            return (
              <label
                key={category}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                  checked
                    ? "border-[#b69a61] bg-[#b69a61]/10"
                    : "border-white/10 bg-white/[0.03] hover:border-white/30"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleModule(category)}
                  className="h-4 w-4 accent-[#b69a61]"
                />

                <span className="text-sm">
                  {labels[category]}
                </span>
              </label>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-white/50">
            {modules.length} de {MODULE_CATEGORIES.length} seleccionados
          </span>

          <button
            type="button"
            onClick={() =>
              setModules(
                modules.length === MODULE_CATEGORIES.length
                  ? []
                  : [...MODULE_CATEGORIES]
              )
            }
            className="text-xs text-[#d4bd8b]"
          >
            {modules.length === MODULE_CATEGORIES.length
              ? "Deseleccionar todos"
              : "Seleccionar todos"}
          </button>
        </div>
      </fieldset>

      <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-6 text-white/60">
        Tu cuenta y los modulos solicitados requieren
        autorizacion administrativa. La seleccion no concede
        permisos automaticos de acceso ni de publicacion.
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || modules.length === 0}
        className="w-full rounded-xl bg-[#b69a61] px-5 py-4 text-sm font-medium text-black transition hover:bg-[#d4bd8b] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading ? "Creando cuenta..." : "Crear cuenta"}
      </button>
    </form>
  );
}
