"use client";

import { useState, type FormEvent } from "react";

export default function VerifyIdentityPage() {
  const [token, setToken] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy || !accepted || verified) return;

    const code = token.trim();

    if (!/^[a-f0-9]{64}$/.test(code)) {
      setFeedback("Revisa el código recibido.");
      return;
    }

    setBusy(true);
    setFeedback("");

    try {
      const response = await fetch(
        "/api/concierge/verify-identity",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: code,
            consentAccepted: true,
            consentVersion: "pem-concierge-link-v1",
          }),
        }
      );

      if (!response.ok) {
        throw new Error("VERIFICATION_FAILED");
      }

      setVerified(true);
      setToken("");
      setAccepted(false);
    } catch {
      setFeedback(
        "No fue posible verificar el código. Comprueba su vigencia y utiliza el navegador original."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-950 px-6 py-24 text-white">
      <section className="mx-auto max-w-lg rounded-xl border border-white/15 p-8">
        <p className="mb-3 text-xs uppercase tracking-widest text-[#c8a96b]">
          Private Estates México
        </p>

        <h1 className="mb-6 text-2xl font-light">
          State Concierge
        </h1>

        {verified ? (
          <p role="status">
            Correo verificado. Tu autorización ha sido registrada.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-6">
            <p className="text-sm text-neutral-300">
              Introduce el código recibido por correo en el
              mismo navegador donde enviaste tu solicitud.
            </p>

            <label className="block text-sm">
              Código de verificación
              <input
                required
                type="text"
                value={token}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => setToken(event.target.value)}
                className="mt-2 w-full rounded border border-white/20 bg-black p-3"
              />
            </label>

            <label className="flex items-start gap-3 text-sm">
              <input
                required
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
              />
              <span>
                Confirmo que autorizo vincular mi actividad
                futura relacionada con este activo a mi
                solicitud comercial para personalizar la
                atención. Puedo retirar mi consentimiento
                de analítica en cualquier momento.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !accepted}
              className="w-full rounded bg-[#c8a96b] px-4 py-3 text-black disabled:opacity-50"
            >
              {busy ? "Verificando..." : "Verificar y autorizar"}
            </button>

            {feedback && (
              <p role="alert" className="text-sm text-neutral-300">
                {feedback}
              </p>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
