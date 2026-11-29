"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export default function ResendVerificationPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading || completed) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        "/api/broker/resend-verification",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
          }),
        }
      );

      if (response.status !== 202) {
        setError(
          "No se pudo procesar la solicitud. Revisa los datos e intenta nuevamente."
        );
        return;
      }

      setCompleted(true);

    } catch {
      setError(
        "No se pudo conectar con el servicio. Intenta nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 py-12 text-white">
      <section className="w-full max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-8 sm:p-10">
        <p className="mb-6 text-xs uppercase tracking-[0.28em] text-[#b69a61]">
          Private Estates México
        </p>

        <h1 className="text-3xl font-light">
          Verifica tu correo
        </h1>

        <p className="mt-4 text-sm leading-7 text-white/60">
          Si no recibiste el correo de verificación o tu
          enlace ha caducado, solicita uno nuevo.
        </p>

        {completed ? (
          <div
            role="status"
            className="mt-7 space-y-4 rounded-xl border border-[#b69a61]/30 bg-[#b69a61]/5 p-5"
          >
            <h2 className="text-lg text-[#d4bd8b]">
              Solicitud recibida
            </h2>

            <p className="text-sm leading-7 text-white/70">
              Si tu cuenta requiere verificación,
              recibirás un correo electrónico.
              Revisa también tu carpeta de spam.
            </p>

            <p className="text-xs leading-6 text-white/50">
              Si solicitaste otro enlace recientemente,
              espera al menos cinco minutos antes de
              volver a intentarlo.
            </p>

            <button
              type="button"
              onClick={() => {
                setEmail("");
                setCompleted(false);
                setError("");
              }}
              className="text-sm text-[#d4bd8b] underline underline-offset-4"
            >
              Utilizar otro correo
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="verification-email"
                className="mb-2 block text-xs text-white/65"
              >
                Correo electrónico
              </label>

              <input
                id="verification-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                maxLength={254}
                disabled={loading}
                required
                className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none transition focus:border-[#b69a61]"
              />
            </div>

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
              disabled={loading || !email.trim()}
              className="w-full rounded-xl bg-[#b69a61] px-5 py-4 text-sm font-medium text-black transition hover:bg-[#d4bd8b] disabled:opacity-40"
            >
              {loading
                ? "Procesando solicitud..."
                : "Solicitar correo de verificación"}
            </button>
          </form>
        )}

        <div className="mt-8 border-t border-white/10 pt-5">
          <Link
            href="/broker/login"
            className="text-sm text-[#d4bd8b]"
          >
            Volver al inicio de sesión
          </Link>
        </div>
      </section>
    </main>
  );
}
