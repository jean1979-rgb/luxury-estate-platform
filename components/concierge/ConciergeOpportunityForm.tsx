"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  OPPORTUNITY_STAGES,
  OPPORTUNITY_STAGE_LABELS,
  isOpportunityStage,
} from "@/lib/concierge/config";

export type OpportunityData = {
  id: string;
  title: string;
  stage: string;
  estimatedValue: string | null;
  currency: string;
  probability: number;
  expectedCloseAt: string | null;
  notes: string | null;
  lostReason: string | null;
  updatedAt: string;
};

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#101112] px-4 py-3 text-sm text-white";

export default function ConciergeOpportunityForm({
  inquiryId,
  assetTitle,
  opportunity,
}: {
  inquiryId: string;
  assetTitle: string;
  opportunity?: OpportunityData;
}) {
  const router = useRouter();

  const [open, setOpen] = useState(false);

  const [title, setTitle] =
    useState(opportunity?.title ?? assetTitle);

  const [stage, setStage] =
    useState(opportunity?.stage ?? "QUALIFICATION");

  const [value, setValue] =
    useState(opportunity?.estimatedValue ?? "");

  const [currency, setCurrency] =
    useState(opportunity?.currency ?? "MXN");

  const [probability, setProbability] =
    useState(opportunity?.probability ?? 0);

  const [closeDate, setCloseDate] =
    useState(
      opportunity?.expectedCloseAt?.slice(0, 10) ?? ""
    );

  const [notes, setNotes] =
    useState(opportunity?.notes ?? "");

  const [lostReason, setLostReason] =
    useState(opportunity?.lostReason ?? "");

  const [version, setVersion] =
    useState(opportunity?.updatedAt ?? "");

  const [busy, setBusy] = useState(false);
  const savingRef = useRef(false);
  const [message, setMessage] = useState("");

  async function save() {
    if (savingRef.current) return;

    savingRef.current = true;
    setBusy(true);
    setMessage("");

    try {
      const url = opportunity
        ? `/api/concierge/opportunities/${encodeURIComponent(opportunity.id)}`
        : `/api/concierge/inquiries/${encodeURIComponent(inquiryId)}/opportunities`;

      const response = await fetch(url, {
        method: opportunity ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          stage,
          estimatedValue: value || null,
          currency,
          probability:
            stage === "WON"
              ? 100
              : stage === "LOST"
                ? 0
                : probability,
          expectedCloseAt: closeDate || null,
          notes,
          lostReason:
            stage === "LOST"
              ? lostReason
              : null,
          ...(opportunity
            ? { updatedAt: version }
            : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          result.message ||
          "No se pudo guardar la oportunidad."
        );
      }

      if (opportunity) {
        setVersion(result.updatedAt);
      } else {
        setTitle(assetTitle);
        setStage("QUALIFICATION");
        setValue("");
        setCurrency("MXN");
        setProbability(0);
        setCloseDate("");
        setNotes("");
        setLostReason("");
      }

      setMessage(result.message);
      setOpen(false);
      router.refresh();

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Error al guardar."
      );

    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 p-4">

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>
          <p className="text-sm font-medium">
            {opportunity
              ? opportunity.title
              : "Nueva oportunidad comercial"}
          </p>

          {opportunity && (
            <>
              <p className="mt-2 text-xs text-white/50">
                {isOpportunityStage(opportunity.stage)
                  ? OPPORTUNITY_STAGE_LABELS[opportunity.stage]
                  : opportunity.stage}
              </p>

              <p className="mt-2 text-xs text-[#d6c3a1]">
                {opportunity.currency}{" "}
                {opportunity.estimatedValue ?? "Sin valor definido"}
                {" · "}
                {opportunity.probability}% de probabilidad
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(!open)}
          className="rounded-lg border border-[#d6c3a1]/40 px-4 py-2 text-xs text-[#d6c3a1]"
        >
          {open
            ? "Cerrar"
            : opportunity
              ? "Editar oportunidad"
              : "+ Crear oportunidad"}
        </button>

      </div>

      {open && (
        <>

          <fieldset
            disabled={busy}
            className="mt-5 grid gap-4 md:grid-cols-2"
          >

            <label className="text-sm text-white/60 md:col-span-2">
              Título

              <input
                className={inputClass}
                value={title}
                maxLength={200}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
              />
            </label>

            <label className="text-sm text-white/60">
              Etapa comercial

              <select
                className={inputClass}
                value={stage}
                onChange={(event) =>
                  setStage(event.target.value)
                }
              >
                {OPPORTUNITY_STAGES.map((item) => (
                  <option key={item} value={item}>
                    {OPPORTUNITY_STAGE_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm text-white/60">
              Moneda

              <select
                className={inputClass}
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value)
                }
              >
                {["MXN", "USD", "EUR", "GBP"].map(
                  (item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="text-sm text-white/60">
              Valor estimado de la operación

              <input
                className={inputClass}
                inputMode="decimal"
                placeholder="Sin separadores de miles"
                maxLength={21}
                value={value}
                onChange={(event) =>
                  setValue(event.target.value)
                }
              />
            </label>

            <label className="text-sm text-white/60">
              Probabilidad de cierre (%)

              <input
                type="number"
                min={0}
                max={100}
                step={1}
                className={inputClass}
                disabled={
                  stage === "WON" ||
                  stage === "LOST"
                }
                value={
                  stage === "WON"
                    ? 100
                    : stage === "LOST"
                      ? 0
                      : probability
                }
                onChange={(event) =>
                  setProbability(
                    Number(event.target.value)
                  )
                }
              />
            </label>

            <label className="text-sm text-white/60">
              Fecha estimada de cierre

              <input
                type="date"
                className={inputClass}
                value={closeDate}
                onChange={(event) =>
                  setCloseDate(event.target.value)
                }
              />
            </label>

            <label className="text-sm text-white/60 md:col-span-2">
              Notas de negociación

              <textarea
                rows={4}
                maxLength={5000}
                className={inputClass}
                value={notes}
                onChange={(event) =>
                  setNotes(event.target.value)
                }
              />
            </label>

            {stage === "LOST" && (
              <label className="text-sm text-white/60 md:col-span-2">
                Motivo de pérdida

                <textarea
                  rows={3}
                  maxLength={1000}
                  className={inputClass}
                  value={lostReason}
                  onChange={(event) =>
                    setLostReason(event.target.value)
                  }
                />
              </label>
            )}

          </fieldset>

          <button
            type="button"
            onClick={save}
            disabled={
              busy ||
              !title.trim() ||
              (
                stage !== "WON" &&
                stage !== "LOST" &&
                (
                  !Number.isInteger(probability) ||
                  probability < 0 ||
                  probability > 100
                )
              ) ||
              (value !== "" &&
                !/^\d{1,18}(\.\d{1,2})?$/.test(value)) ||
              (
                stage === "LOST" &&
                !lostReason.trim()
              )
            }
            className="mt-5 rounded-xl bg-[#d6c3a1] px-6 py-3 text-sm font-medium text-black disabled:opacity-40"
          >
            {busy ? "Guardando..." : "Guardar oportunidad"}
          </button>

        </>
      )}

      {message && (
        <p role="status" className="mt-3 text-sm text-white/60">
          {message}
        </p>
      )}

    </div>
  );
}
