"use client";

import { useState } from "react";

type Row = Record<string, unknown>;

function object(v: unknown): Row {
  return v && typeof v === "object" && !Array.isArray(v)
    ? v as Row : {};
}

function rows(v: unknown): Row[] {
  return Array.isArray(v) ? v.map(object) : [];
}

function num(v: unknown): string {
  return typeof v === "number"
    ? v.toLocaleString("es-MX", { maximumFractionDigits: 2 })
    : "—";
}

function money(v: unknown): string {
  return typeof v === "number"
    ? v.toLocaleString("es-MX", {
        style: "currency",
        currency: "MXN",
        maximumFractionDigits: 0
      })
    : "Consultar";
}

export default function DevelopmentCommercial({
  data,
  showVideos = false
}: {
  data: unknown;
  showVideos?: boolean;
}) {
  const d = object(data);
  const commercial = object(d.commercialReference);
  const specs = object(d.specifications);

  const inventory = rows(d.inventory);
  const plans = rows(d.paymentPlans ?? commercial.paymentPlans);
  const videos = rows(d.videos);
  const finishes = Array.isArray(d.finishes)
    ? d.finishes.filter((v): v is string => typeof v === "string")
    : [];

  const [module, setModule] = useState("");
  const [search, setSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minArea, setMinArea] = useState("");
  const [sort, setSort] = useState("price");
  const [selected, setSelected] = useState("");
  const [payment, setPayment] = useState(0);

  const listed = inventory.filter(
    r => r.status === "PRICE_LISTED" &&
      typeof r.priceMXN === "number"
  );

  function moduleOf(r: Row) {
    return String(r.module ?? r.unit ?? "")
      .replace(/\s.*$/, "").slice(-1);
  }

  const modules = [...new Set(listed.map(moduleOf))].sort();

  const filtered = listed.filter(r =>
    (!module || moduleOf(r) === module) &&
    (!search || String(r.unit).toLowerCase().includes(search.toLowerCase())) &&
    (!maxPrice || Number(r.priceMXN) <= Number(maxPrice)) &&
    (!minArea || Number(r.totalM2) >= Number(minArea))
  ).sort((a, b) => sort === "area"
    ? Number(b.totalM2) - Number(a.totalM2)
    : Number(a.priceMXN) - Number(b.priceMXN));

  const unit = listed.find(r => String(r.unit) === selected)
    ?? [...listed].sort(
      (a,b) => Number(a.priceMXN) - Number(b.priceMXN)
    )[0];

  const plan = plans[payment];
  const base = Number(unit?.priceMXN ?? 0);
  const discount = Number(plan?.discountPercent ?? 0);
  const total = base * (1 - discount / 100);
  const installments = Number(plan?.monthlyInstallments ?? 0);

  const panel = {
    border: "1px solid rgba(128,128,128,.3)",
    borderRadius: 18,
    padding: 20
  };

  const grid = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))",
    gap: 14
  };

  const control = {
    width: "100%",
    padding: 12,
    border: "1px solid rgba(128,128,128,.4)",
    borderRadius: 9,
    background: "transparent",
    color: "inherit",
    colorScheme: "light dark" as const
  };

  if (!inventory.length && !plans.length &&
      !finishes.length && !(showVideos && videos.length)) return null;

  return (
    <section style={{
      display: "grid", gap: 32,
      margin: "40px auto", padding: "0 16px",
      width: "100%", maxWidth: 1200
    }}>
      <div>
        <p style={{letterSpacing: 3, opacity: .65, fontSize: 12}}>
          INFORMACIÓN COMERCIAL
        </p>
        <h2 style={{fontSize: 30, marginTop: 10}}>
          Residencias y oportunidades
        </h2>
        <p style={{marginTop: 12, lineHeight: 1.7}}>
          {String(d.description ?? "")}
        </p>
      </div>

      {listed.length > 0 && (
        <>
          <div style={grid}>
            <div style={panel}>
              <p>Precio desde</p>
              <strong style={{fontSize: 25}}>
                {money(Math.min(...listed.map(r => Number(r.priceMXN))))}
              </strong>
              <p>MXN</p>
            </div>
            <div style={panel}>
              <p>Precio máximo reportado</p>
              <strong style={{fontSize: 25}}>
                {money(Math.max(...listed.map(r => Number(r.priceMXN))))}
              </strong>
              <p>MXN</p>
            </div>
            <div style={panel}>
              <p>Residencias con precio</p>
              <strong style={{fontSize: 25}}>{listed.length}</strong>
            </div>
            {typeof specs.commercialModules === "number" && (
              <div style={panel}>
                <p>Módulos comerciales</p>
                <strong style={{fontSize: 25}}>
                  {num(specs.commercialModules)}
                </strong>
              </div>
            )}
          </div>

          <div style={panel}>
            <h2 style={{fontSize: 25, marginBottom: 18}}>
              Inventario de residencias
            </h2>

            <div style={grid}>
              <label>
                Módulo
                <select style={control} value={module}
                  onChange={e => setModule(e.target.value)}>
                  <option value="">Todos</option>
                  {modules.map(m =>
                    <option key={m} value={m}>Módulo {m}</option>
                  )}
                </select>
              </label>

              <label>
                Departamento
                <input style={control} value={search}
                  placeholder="Buscar número"
                  onChange={e => setSearch(e.target.value)} />
              </label>

              <label>
                Precio máximo MXN
                <input style={control} type="number" min="0"
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)} />
              </label>

              <label>
                Superficie mínima m²
                <input style={control} type="number" min="0"
                  value={minArea}
                  onChange={e => setMinArea(e.target.value)} />
              </label>

              <label>
                Ordenar
                <select style={control} value={sort}
                  onChange={e => setSort(e.target.value)}>
                  <option value="price">Menor precio</option>
                  <option value="area">Mayor superficie</option>
                </select>
              </label>
            </div>

            <p style={{margin: "20px 0", opacity: .7}}>
              {filtered.length} residencias encontradas
            </p>

            <div style={{overflowX: "auto"}}>
              <table style={{
                width: "100%", minWidth: 650,
                borderCollapse: "collapse", textAlign: "left"
              }}>
                <thead>
                  <tr>
                    {["Departamento", "Interior m²", "Terraza m²",
                      "Total m²", "Precio MXN"].map(h =>
                      <th key={h} style={{padding: 12}}>{h}</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, i) => (
                    <tr key={i} style={{
                      borderTop: "1px solid rgba(128,128,128,.2)"
                    }}>
                      {[
                        String(r.unit),
                        num(r.interiorM2),
                        num(r.terraceM2),
                        num(r.totalM2),
                        money(r.priceMXN)
                      ].map((v,j) =>
                        <td key={j} style={{padding: 12}}>{v}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p style={{fontSize: 12, opacity: .7, marginTop: 18}}>
              Precios de referencia sujetos a actualización y disponibilidad.
            </p>
          </div>
        </>
      )}

      {plans.length > 0 && (
        <div style={panel}>
          <h2 style={{fontSize: 25, marginBottom: 20}}>
            Esquemas de pago
          </h2>

          <div style={grid}>
            {plans.map((p,i) => (
              <button key={i}
                onClick={() => setPayment(i)}
                style={{
                  ...panel,
                  textAlign: "left",
                  cursor: "pointer",
                  color: "inherit",
                  background: payment === i
                    ? "rgba(128,128,128,.18)" : "transparent",
                  outline: payment === i
                    ? "2px solid currentColor" : "none"
                }}>
                <strong style={{fontSize: 27}}>
                  {num(p.discountPercent)}%
                </strong>
                <p>Descuento</p>
                <p>Enganche: {num(p.downPaymentPercent)}%</p>
                <p>Mensualidades: {num(p.monthlyPaymentsPercent)}%</p>
                <p>Escrituración: {num(p.closingPercent)}%</p>
              </button>
            ))}
          </div>

          {unit && plan && (
            <div style={{marginTop: 28}}>
              <h3 style={{fontSize: 22, marginBottom: 14}}>
                Simulador de inversión
              </h3>

              <select style={control}
                value={String(unit.unit)}
                onChange={e => setSelected(e.target.value)}>
                {listed.map((r,i) => (
                  <option key={i} value={String(r.unit)}>
                    {String(r.unit)} — {money(r.priceMXN)}
                  </option>
                ))}
              </select>

              <div style={{...grid, marginTop: 18}}>
                {[
                  ["Precio de lista", base],
                  ["Ahorro", base - total],
                  ["Precio con descuento", total],
                  ["Apartado", Number(plan.reservationMXN ?? 0)],
                  ["Enganche", total * Number(plan.downPaymentPercent) / 100],
                  ["Saldo a escrituración", total * Number(plan.closingPercent) / 100],
                  ...(installments > 0 ? [[
                    `${installments} mensualidades de`,
                    total * Number(plan.monthlyPaymentsPercent) / 100 / installments
                  ]] : [])
                ].map(([label,value]) => (
                  <div key={String(label)} style={panel}>
                    <p>{String(label)}</p>
                    <strong style={{fontSize: 21}}>{money(value)}</strong>
                  </div>
                ))}
              </div>

              <p style={{fontSize: 12, opacity: .7, marginTop: 16}}>
                Simulación informativa. La aplicación del apartado al
                enganche y las condiciones finales deben confirmarse.
              </p>
            </div>
          )}
        </div>
      )}

      {finishes.length > 0 && (
        <div>
          <h2 style={{fontSize: 25, marginBottom: 18}}>
            Acabados y equipamiento
          </h2>
          <div style={grid}>
            {finishes.map((f,i) =>
              <div key={i} style={panel}>{f}</div>
            )}
          </div>
        </div>
      )}

      {showVideos && videos.length > 1 && (
        <div>
          <h2 style={{fontSize: 25, marginBottom: 18}}>
            Videos del desarrollo
          </h2>
          <div style={grid}>
            {videos.slice(1).map((v,i) => (
              <div key={i} style={panel}>
                <video controls playsInline preload="none"
                  src={String(v.url)}
                  poster={typeof v.posterUrl === "string"
                    ? v.posterUrl : undefined}
                  style={{width: "100%", borderRadius: 12}} />
                <p style={{marginTop: 12}}>
                  Video {i + 2} del desarrollo
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
