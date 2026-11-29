"use client";

import { useState } from "react";

type DailyActivity = {
  day: string;
  visitors: number;
  sessions: number;
  assetViews: number;
  activeSeconds: number;
};

type Metric = "visitors" | "sessions" | "assetViews" | "activeSeconds";

const metrics: { key: Metric; label: string }[] = [
  { key: "visitors", label: "Visitantes" },
  { key: "sessions", label: "Sesiones" },
  { key: "assetViews", label: "Visitas a activos" },
  { key: "activeSeconds", label: "Tiempo activo" },
];

const number = new Intl.NumberFormat("es-MX");

export default function AdminActivityChart({
  data,
}: {
  data: DailyActivity[];
}) {
  const [metric, setMetric] = useState<Metric>("visitors");

  const values = data.map(item =>
    metric === "activeSeconds"
      ? item.activeSeconds / 60
      : item[metric]
  );

  const max = Math.max(1, ...values);
  const hasActivity = values.some(value => value > 0);

  return (
    <section className="space-y-5 rounded-xl border border-white/10 bg-[#111214] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-medium">Evolución de actividad</h2>
          <p className="mt-1 text-xs text-white/40">
            Registros diarios · UTC
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {metrics.map(item => (
            <button
              key={item.key}
              type="button"
              aria-pressed={metric === item.key}
              onClick={() => setMetric(item.key)}
              className={
                "rounded-lg border px-3 py-2 text-xs " +
                (metric === item.key
                  ? "border-[#b99a60] text-[#e2c895]"
                  : "border-white/10 text-white/50")
              }
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {!hasActivity ? (
        <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-white/10">
          <p className="text-sm text-white/40">
            Sin actividad registrada para esta métrica.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="flex h-56 min-w-full items-end gap-1">
            {data.map((item, index) => (
              <div
                key={item.day}
                className="flex h-full min-w-[12px] flex-1 flex-col justify-end"
                title={
                  item.day + ": " +
                  number.format(values[index]) +
                  (metric === "activeSeconds" ? " min" : "")
                }
              >
                <div
                  className="rounded-t-sm bg-[#b99a60] transition-all hover:bg-[#e2c895]"
                  style={{
                    height: String(values[index] / max * 100) + "%",
                  }}
                />
              </div>
            ))}
          </div>

          <div className="mt-3 flex justify-between text-xs text-white/40">
            <span>{data[0]?.day}</span>
            <span>{data[data.length - 1]?.day}</span>
          </div>
        </div>
      )}

      <p className="text-xs text-white/40">
        {metric === "activeSeconds"
          ? "Tiempo activo expresado en minutos."
          : "Cada barra representa un día del periodo."}
      </p>
    </section>
  );
}
