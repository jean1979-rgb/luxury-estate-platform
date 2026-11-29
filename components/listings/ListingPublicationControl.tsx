"use client";

import { useState } from "react";
import type { ListingCategory } from "@/lib/listings/categories";
import { LISTING_CATEGORY_ROUTES } from "@/lib/listings/category-routes";
import { useRouter } from "next/navigation";

type Props = {
  category: ListingCategory;
  id: string;
  status: string;
};

export default function ListingPublicationControl({
  category,
  id,
  status,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const published = status === "PUBLISHED";

  async function changePublication() {
    if (busy) return;

    const nextStatus = published ? "DRAFT" : "PUBLISHED";

    setBusy(true);
    setMessage("");
    setError(false);

    try {
      const response = await fetch(
        `/api/listings/${LISTING_CATEGORY_ROUTES[category]}/${encodeURIComponent(id)}/publication`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: nextStatus,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        const missing = Array.isArray(result.missing)
          ? ` Requisitos: ${result.missing.join(", ")}.`
          : "";

        throw new Error(
          (result.message || "No se pudo cambiar el estado.") +
          missing
        );
      }

      setMessage(result.message);
      router.refresh();

    } catch (err) {
      setError(true);
      setMessage(
        err instanceof Error
          ? err.message
          : "Error de publicación."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <span
        className={
          published
            ? "rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300"
            : "rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60"
        }
      >
        {published ? "Publicado" : "Borrador"}
      </span>

      <button
        type="button"
        disabled={busy}
        onClick={changePublication}
        className="rounded-lg border border-[#d6c3a1]/30 px-3 py-2 text-xs text-[#d6c3a1] transition hover:bg-[#d6c3a1]/10 disabled:opacity-40"
      >
        {busy
          ? "Procesando..."
          : published
            ? "Despublicar"
            : "Publicar activo"}
      </button>

      {message && (
        <p
          role="status"
          className={
            error
              ? "max-w-xs text-xs text-red-300"
              : "max-w-xs text-xs text-emerald-300"
          }
        >
          {message}
        </p>
      )}
    </div>
  );
}
