"use client";

import { useState, type FormEvent } from "react";

import {
  INQUIRY_INTENTS,
  INQUIRY_INTENT_LABELS,
  type InquiryIntent,
  type ConciergeAssetReference,
} from "@/lib/concierge/config";

type Props = {
  asset: ConciergeAssetReference;
  assetTitle: string;
  privacyVersion: string;
  privacyUrl: string;
};

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#101112] px-4 py-3 text-sm text-white outline-none focus:border-[#d6c3a1]/60";

export default function ConciergeInquiryForm({
  asset,
  assetTitle,
  privacyVersion,
  privacyUrl,
}: Props) {
  const [open, setOpen] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [intent, setIntent] =
    useState<InquiryIntent>("INFORMATION");

  const [message, setMessage] = useState("");

  const [consentAccepted, setConsentAccepted] =
    useState(false);

  const [marketingConsent, setMarketingConsent] =
    useState(false);

  const [website, setWebsite] = useState("");
  const [identityLinkConsent, setIdentityLinkConsent] =
    useState(false);

  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy || sent) return;

    setFeedback("");

    if (fullName.trim().length < 2) {
      setFeedback("Indica tu nombre completo.");
      return;
    }

    if (!email.trim() && !phone.trim()) {
      setFeedback(
        "Indica un correo electrónico o teléfono."
      );
      return;
    }

    const normalizedPhone =
      phone.trim().replace(/[\s().-]/g, "");

    if (
      normalizedPhone &&
      !/^\+[1-9]\d{7,14}$/.test(normalizedPhone)
    ) {
      setFeedback(
        "Incluye el código internacional de tu teléfono. Ejemplo: +52."
      );
      return;
    }

    if (!consentAccepted) {
      setFeedback(
        "Debes aceptar el aviso de privacidad."
      );
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(
        "/api/concierge/inquiries",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            asset,
            contact: {
              fullName: fullName.trim(),
              email: email.trim() || null,
              phone: normalizedPhone || null,
              preferredLanguage: "es",
              consentAccepted,
              consentVersion: privacyVersion,
              marketingConsent,
            },
            intent,
            message: message.trim() || null,

          identityLinkConsent: identityLinkConsent && Boolean(email.trim()),
          identityLinkConsentVersion: "pem-concierge-link-v1",
            website,
          }),
        }
      );

      if (response.status === 202) {
        setSent(true);
        setIdentityLinkConsent(false);
        setFullName("");
        setEmail("");
        setPhone("");
        setMessage("");

        setFeedback(
          "Gracias por tu interés. Si necesitas atención inmediata, utiliza nuestro canal directo de WhatsApp."
        );

        return;
      }

      setFeedback(
        "No fue posible procesar tu solicitud. Puedes contactarnos directamente por WhatsApp."
      );

    } catch {
      setFeedback(
        "No fue posible conectar con State Concierge. Inténtalo más tarde."
      );

    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="my-8 rounded-2xl border border-[#d6c3a1]/20 bg-[#171819] p-6 text-[#f5f1eb] md:p-8">

      <p className="text-[10px] uppercase tracking-[0.3em] text-[#d6c3a1]">
        Private Estates Mexico
      </p>

      <h2 className="mt-3 text-2xl font-light md:text-3xl">
        State Concierge
      </h2>

      <p className="mt-3 text-sm leading-relaxed text-white/60">
        Atención personalizada para conocer más sobre
        {" "}{assetTitle}.
      </p>

      {!sent && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          disabled={busy}
          aria-expanded={open}
          className="mt-5 rounded-xl border border-[#d6c3a1]/50 px-6 py-3 text-sm text-[#d6c3a1]"
        >
          {open
            ? "Cerrar formulario"
            : "Solicitar atención personalizada"}
        </button>
      )}

      {open && !sent && (
        <form
          onSubmit={submit}
          className="mt-6"
        >

          <fieldset
            disabled={busy}
            className="grid gap-4 md:grid-cols-2"
          >

            <label className="text-sm text-white/60 md:col-span-2">
              Nombre completo *

              <input
                className={inputClass}
                autoComplete="name"
                maxLength={160}
                required
                value={fullName}
                onChange={(event) =>
                  setFullName(event.target.value)
                }
              />
            </label>

            <label className="text-sm text-white/60">
              Correo electrónico

              <input
                type="email"
                autoComplete="email"
                maxLength={254}
                className={inputClass}
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
              />
            </label>

            <label className="text-sm text-white/60">
              Teléfono con código internacional

              <input
                type="tel"
                autoComplete="tel"
                placeholder="+52"
                maxLength={30}
                className={inputClass}
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value)
                }
              />
            </label>

            <label className="text-sm text-white/60 md:col-span-2">
              ¿Cómo podemos ayudarte?

              <select
                className={inputClass}
                value={intent}
                onChange={(event) =>
                  setIntent(
                    event.target.value as InquiryIntent
                  )
                }
              >
                {INQUIRY_INTENTS.map((item) => (
                  <option
                    key={item}
                    value={item}
                  >
                    {INQUIRY_INTENT_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm text-white/60 md:col-span-2">
              Mensaje adicional

              <textarea
                rows={4}
                maxLength={3000}
                className={inputClass}
                value={message}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
              />
            </label>

            <div
              className="hidden"
              aria-hidden="true"
            >
              <label>
                Website

                <input
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(event) =>
                    setWebsite(event.target.value)
                  }
                />
              </label>
            </div>

            <label className="flex items-start gap-3 text-xs leading-relaxed text-white/60 md:col-span-2">

              <input
                type="checkbox"
                required
                checked={consentAccepted}
                onChange={(event) =>
                  setConsentAccepted(
                    event.target.checked
                  )
                }
                className="mt-1 accent-[#d6c3a1]"
              />

              <span>
                He leído y acepto el{" "}

                <a
                  href={privacyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#d6c3a1] underline"
                >
                  aviso de privacidad
                </a>

                {" "}y autorizo el tratamiento de mis
                datos para atender esta solicitud.
              </span>

            </label>

            {email.trim() && (
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={identityLinkConsent}
                  onChange={(event) =>
                    setIdentityLinkConsent(event.target.checked)
                  }
                />
                <span>
                  Autorizo voluntariamente que, después de
                  verificar mi correo, mi actividad futura
                  relacionada con este activo se vincule con
                  mi solicitud en State Concierge para
                  personalizar la atención. Requiere tener
                  activado el consentimiento de analítica.
                  No es obligatorio para enviar mi solicitud.
                </span>
              </label>
            )}
            <label className="flex items-start gap-3 text-xs leading-relaxed text-white/60 md:col-span-2">

              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(event) =>
                  setMarketingConsent(
                    event.target.checked
                  )
                }
                className="mt-1 accent-[#d6c3a1]"
              />

              <span>
                Deseo recibir novedades y futuras
                oportunidades de Private Estates México.
                Opcional.
              </span>

            </label>

          </fieldset>

          <button
            type="submit"
            disabled={busy || !consentAccepted}
            className="mt-6 w-full rounded-xl bg-[#d6c3a1] px-6 py-4 text-sm font-medium text-black disabled:opacity-40 md:w-auto"
          >
            {busy
              ? "Procesando solicitud..."
              : "Enviar solicitud"}
          </button>

        </form>
      )}

      {feedback && (
        <p
          role="status"
          className="mt-5 rounded-xl border border-white/10 p-4 text-sm leading-relaxed text-white/70"
        >
          {feedback}
        </p>
      )}

    </section>
  );
}
