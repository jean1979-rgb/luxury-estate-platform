"use client";

import { useEffect, useRef, useState } from "react";
import {
  setIntelligenceTrackingConsent,
} from "@/lib/intelligence/tracker";

import {
  INTELLIGENCE_CONSENT_VERSION,
} from "@/lib/intelligence/consent-contract";

const ENDPOINT = "/api/intelligence/consent";

const STORAGE_KEY =
  "pem-intelligence-preference-" +
  INTELLIGENCE_CONSENT_VERSION;

type Preference = "accepted" | "rejected" | null;

function readRejection(): boolean {
  try {
    const until = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

function saveRejection() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      String(Date.now() + 30 * 24 * 60 * 60 * 1000)
    );
  } catch {
    // La preferencia se mantiene en memoria.
  }
}

function clearRejection() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // El servidor conserva la autoridad del consentimiento.
  }
}

export default function IntelligenceConsent() {
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [preference, setPreference] =
    useState<Preference>(null);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pending = useRef(false);
  const rejectedInMemory = useRef(false);
  const mounted = useRef(false);
  const revision = useRef(0);
  const restoreController = useRef<AbortController | null>(null);
  const restoreRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    mounted.current = true;
    setIntelligenceTrackingConsent(false);

    function invalidate() {
      revision.current++;
      restoreController.current?.abort();
      setIntelligenceTrackingConsent(false);
    }

    async function restore() {
      if (!mounted.current || pending.current ||
          document.visibilityState !== "visible") return;

      invalidate();

      const currentRevision = revision.current;
      const controller = new AbortController();
      restoreController.current = controller;

      const timeout = window.setTimeout(
        () => controller.abort(),
        10000
      );

      function isCurrent() {
        return (
          mounted.current &&
          !pending.current &&
          document.visibilityState === "visible" &&
          !controller.signal.aborted &&
          revision.current === currentRevision
        );
      }

      try {
        const response = await fetch(ENDPOINT, {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!isCurrent()) return;

        if (
          !response.ok ||
          data.ok !== true ||
          data.version !== INTELLIGENCE_CONSENT_VERSION ||
          typeof data.enabled !== "boolean" ||
          typeof data.accepted !== "boolean"
        ) {
          throw new Error("CONSENT_NOT_CONFIRMED");
        }

        setEnabled(data.enabled);

        if (!data.enabled) {
          setPreference(null);
          setOpen(false);
          return;
        }

        const rejected = rejectedInMemory.current || readRejection();

        if (data.accepted && !rejected) {
          setIntelligenceTrackingConsent(true);
          setPreference("accepted");
        } else if (!data.accepted && rejected) {
          setPreference("rejected");
        } else {
          setPreference(null);
          setOpen(true);
        }
      } catch {
        if (isCurrent()) {
          setIntelligenceTrackingConsent(false);
        }
      } finally {
        window.clearTimeout(timeout);

        if (
          mounted.current &&
          revision.current === currentRevision
        ) {
          setReady(true);
        }

        if (restoreController.current === controller) {
          restoreController.current = null;
        }
      }
    }

    restoreRef.current = restore;

    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        invalidate();
        void restore();
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void restore();
      } else {
        invalidate();
      }
    }

    function handlePageHide() {
      invalidate();
    }

    function handlePageShow() {
      void restore();
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void restore();
      }
    }, 60000);

    window.addEventListener("storage", handleStorage);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibility);

    void restore();

    return () => {
      mounted.current = false;
      invalidate();
      restoreRef.current = null;

      window.clearInterval(interval);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, []);

  async function save(
    action: "ACCEPT" | "REJECT" | "REVOKE"
  ) {
    if (pending.current || !mounted.current) return;

    pending.current = true;
    revision.current++;
    restoreController.current?.abort();

    const currentRevision = revision.current;

    setIntelligenceTrackingConsent(false);
    setSaving(true);
    setError("");

    if (action !== "ACCEPT") {
      rejectedInMemory.current = true;
      saveRejection();
      setPreference(null);
    }

    const saveController = new AbortController();
    const saveTimeout = window.setTimeout(
      () => saveController.abort(), 10000
    );

    try {
      const response = await fetch(ENDPOINT, {
        signal: saveController.signal,
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          version: INTELLIGENCE_CONSENT_VERSION,
        }),
      });

      const data = await response.json();

      if (
        !response.ok ||
        data.ok !== true ||
        data.version !== INTELLIGENCE_CONSENT_VERSION ||
        data.accepted !== (action === "ACCEPT")
      ) {
        throw new Error("CONSENT_NOT_CONFIRMED");
      }

      if (
        !mounted.current ||
        revision.current !== currentRevision
      ) {
        return;
      }

      if (action === "ACCEPT") {
        rejectedInMemory.current = false;
        clearRejection();
        setPreference("accepted");
      } else {
        saveRejection();
        setPreference("rejected");
      }

      setOpen(false);
    } catch {
      if (mounted.current) {
        setError(
          action === "ACCEPT"
            ? "No se pudo activar la analítica. Puedes seguir navegando."
            : "No se pudo confirmar el rechazo en el servidor. Inténtalo nuevamente."
        );
      }
    } finally {
      window.clearTimeout(saveTimeout);
      pending.current = false;

      if (mounted.current) {
        setSaving(false);

        if (document.visibilityState === "visible") {
          void restoreRef.current?.();
        }
      }
    }
  }

  if (!ready || !enabled) return null;

  const buttonClass =
    "min-h-11 flex-1 rounded-lg border border-[#b99a60] " +
    "px-4 py-2.5 text-sm font-medium text-[#e2c895] " +
    "transition-colors hover:bg-white/10 " +
    "focus-visible:outline focus-visible:outline-2 " +
    "focus-visible:outline-offset-2 " +
    "disabled:opacity-50";

  return (
    <>
      {open ? (
        <section
          role="region"
          aria-label="Preferencias de privacidad"
          className="fixed bottom-4 left-4 right-4 z-[100] max-h-[80dvh] overflow-y-auto rounded-xl border border-[#b99a60]/40 bg-[#101113] p-5 text-white shadow-2xl sm:left-auto sm:w-[420px]"
        >
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#c5a66d]">
            Private Estates México
          </p>

          <h2 className="mt-2 text-lg font-medium">
            Tu privacidad
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-white/75">
            Con tu autorización, utilizamos analítica opcional
            para conocer qué propiedades, activos, fotografías
            y recorridos generan mayor interés.
            Puedes rechazarla y seguir navegando normalmente.
          </p>

          <p className="mt-3 text-xs leading-relaxed text-white/60">
            Puedes cambiar tu preferencia en cualquier momento.
            La autorización de analítica tiene una vigencia
            de 30 días y es independiente de las solicitudes
            comerciales.
          </p>

          {preference === "accepted" && (
            <p className="mt-3 text-xs text-[#e2c895]">
              Analítica actualmente autorizada.
            </p>
          )}

          {error && (
            <p role="alert" className="mt-3 text-xs text-red-300">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              className={buttonClass}
              onClick={() => void save(
                preference === "accepted"
                  ? "REVOKE"
                  : "REJECT"
              )}
            >
              {preference === "accepted"
                ? "Revocar analítica"
                : "Rechazar"}
            </button>

            <button
              type="button"
              disabled={saving}
              className={buttonClass}
              onClick={() => void save("ACCEPT")}
            >
              {saving ? "Guardando..." : "Aceptar analítica"}
            </button>
          </div>

          {preference !== null && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setOpen(false)}
              className="mt-4 text-xs text-white/70 underline underline-offset-4"
            >
              Cerrar preferencias
            </button>
          )}
        </section>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError("");
            setOpen(true);
          }}
          className="fixed bottom-3 left-3 z-[99] rounded-lg border border-[#b99a60]/40 bg-[#101113] px-3 py-2 text-xs text-[#e2c895] shadow-lg"
        >
          Privacidad
        </button>
      )}
    </>
  );
}
