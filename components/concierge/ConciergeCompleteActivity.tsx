"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ConciergeCompleteActivity({
  id,
}: {
  id: string;
}) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [message, setMessage] = useState("");

  async function complete() {
    if (busy || completed) return;

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/concierge/activities/${encodeURIComponent(id)}/complete`,
        { method: "PATCH" }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message ||
          "No se pudo completar la actividad."
        );
      }

      setCompleted(true);
      router.refresh();

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error de actualización."
      );

    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">

      <button
        type="button"
        disabled={busy || completed}
        onClick={complete}
        className="rounded-lg border border-[#d6c3a1]/40 px-4 py-2 text-xs text-[#d6c3a1] disabled:opacity-50"
      >
        {completed
          ? "Completada"
          : busy
            ? "Actualizando..."
            : "Marcar como completada"}
      </button>

      {message && (
        <p role="status" className="mt-2 text-xs text-white/60">
          {message}
        </p>
      )}

    </div>
  );
}
