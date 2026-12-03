import DevelopmentCommercial from "./DevelopmentCommercial";

type Row = Record<string, unknown>;

function object(value: unknown): Row {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Row
    : {};
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.map(object) : [];
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}

function number(value: unknown): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Por confirmar";
  }

  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 2
  }).format(value);
}

function money(value: unknown): string {
  return typeof value === "number"
    ? new Intl.NumberFormat("es-MX", {
        style: "currency",
        currency: "MXN",
        maximumFractionDigits: 0
      }).format(value)
    : "Consultar";
}

export default function DevelopmentDetails({
  data
}: {
  data: unknown;
}) {

  const d = object(data);

  if (!d.projectedUnits) return <DevelopmentCommercial data={data} showVideos />;

  const specs = object(d.specifications);
  const finishes = object(d.finishes);
  const commercial = object(d.commercialReference);

  const towers = rows(d.towers);
  const typologies = rows(d.typologies);
  const amenities = strings(d.amenities);
  const references = rows(commercial.towerReferences);

  const metrics = [
    ["Torres residenciales", number(towers.length)],
    ["Departamentos proyectados", number(d.projectedUnits)],
    ["Tipologías", number(typologies.length)],
    ["Niveles por torre", number(specs.floorsPerTower)],
    ["Superficie del terreno", `${number(d.landAreaM2)} m²`],
    ["Superficie de construcción", `${number(d.constructionAreaM2)} m²`]
  ];

  const panel = {
    border: "1px solid rgba(128,128,128,.25)",
    borderRadius: 16,
    padding: 22
  };

  const grid = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
    gap: 16
  };

  return (
    <section style={{
      width: "100%",
      maxWidth: 1200,
      margin: "48px auto",
      padding: "0 20px",
      display: "grid",
      gap: 32
    }}>

      <div>
        <p style={{letterSpacing: 3, opacity: .7}}>
          EL DESARROLLO
        </p>

        <h2 style={{fontSize: 30, fontWeight: 600}}>
          Arquitectura y estilo de vida
        </h2>

        <p style={{lineHeight: 1.8, marginTop: 16}}>
          {String(d.description || "")}
        </p>

        {typeof d.architect === "string" && (
          <p style={{marginTop: 12}}>
            Arquitectura: {d.architect}
          </p>
        )}
      </div>

      <div style={grid}>
        {metrics.map(([label, value]) => (
          <div key={label} style={panel}>
            <p style={{opacity: .7, fontSize: 13}}>
              {label}
            </p>
            <strong style={{fontSize: 25}}>
              {value}
            </strong>
          </div>
        ))}
      </div>

      <div>
        <h2 style={{fontSize: 26, marginBottom: 20}}>
          Tipologías residenciales
        </h2>

        <div style={grid}>
          {typologies.map((t, i) => (
            <article key={String(t.externalId || i)} style={panel}>
              <p style={{opacity: .7}}>
                Torre {String(t.tower)}
              </p>

              <h3 style={{fontSize: 21, margin: "10px 0"}}>
                {String(t.name)}
              </h3>

              <strong>
                {typeof t.areaReportedM2 === "number"
                  ? `${number(t.areaReportedM2)} m²`
                  : "Superficie por confirmar"}
              </strong>

              <p style={{fontSize: 13, opacity: .7, marginTop: 12}}>
                Consultar disponibilidad
              </p>

              {/* ESTATE_TYPOLOGY_PLAN */}
              {strings(t.planUrls).filter(
                url => url.startsWith("https://")
              ).map(url => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "block",
                    marginTop: 16,
                    border: "1px solid rgba(128,128,128,.3)",
                    borderRadius: 8,
                    overflow: "hidden",
                    color: "inherit",
                    textDecoration: "none"
                  }}
                >
                  <img
                    src={url}
                    alt={`Plano ${String(t.name)}`}
                    loading="lazy"
                    style={{
                      width: "100%",
                      height: 180,
                      objectFit: "contain",
                      background: "#fff"
                    }}
                  />
                  <span style={{
                    display: "block",
                    padding: 12,
                    textAlign: "center"
                  }}>
                    Ver plano arquitectónico
                  </span>
                </a>
              ))}

            </article>
          ))}
        </div>

        <p style={{fontSize: 12, opacity: .7, marginTop: 14}}>
          Superficies documentales sujetas a confirmación.
        </p>
      </div>

      <div>
        <h2 style={{fontSize: 26, marginBottom: 20}}>
          Amenidades
        </h2>

        <div style={grid}>
          {amenities.map(a => (
            <div key={a} style={panel}>{a}</div>
          ))}
        </div>
      </div>

      <div style={panel}>
        <h2 style={{fontSize: 24, marginBottom: 18}}>
          Especificaciones y acabados
        </h2>

        <div style={{display: "grid", gap: 12}}>
          <p>
            Estacionamientos por residencia:
            {" "}{number(specs.parkingSpaces)}
          </p>

          <p>Bodega: {number(specs.storageM2)} m²</p>

          <p>
            Altura interior reportada:
            {" "}{number(specs.ceilingHeightMinM)}
            {" – "}{number(specs.ceilingHeightMaxM)} m
          </p>

          <p>Cocina: {String(finishes.kitchen || "Consultar")}</p>
          <p>Pisos: {String(finishes.flooring || "Consultar")}</p>
          <p>Entrega: {String(finishes.delivery || "Consultar")}</p>
        </div>
      </div>


      {/* ESTATE_NATIVE_FLOOR_PLANS */}
      {Array.isArray(d.floorPlans) && d.floorPlans.length > 0 && (
        <div>
          <h2 style={{fontSize: 26, marginBottom: 20}}>
            Planos arquitectónicos
          </h2>

          <div style={grid}>
            {d.floorPlans.map((item, i) => {
              const plan = object(item);

              const url = typeof item === "string"
                ? item
                : String(plan.url || plan.image || plan.src || "");

              if (!url.startsWith("https://")) return null;

              const label = String(
                plan.title || plan.name || `Plano ${i + 1}`
              );

              return (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    ...panel,
                    display: "block",
                    color: "inherit",
                    textDecoration: "none"
                  }}
                >
                  <img
                    src={url}
                    alt={label}
                    loading="lazy"
                    style={{
                      width: "100%",
                      height: 240,
                      objectFit: "contain",
                      background: "#fff",
                      borderRadius: 8
                    }}
                  />

                  <h3 style={{marginTop: 14}}>
                    {label}
                  </h3>

                  <p style={{fontSize: 13, opacity: .7}}>
                    Ampliar plano
                  </p>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {references.length > 0 && (
        <div>
          <h2 style={{fontSize: 26, marginBottom: 20}}>
            Información comercial de referencia
          </h2>

          <div style={grid}>
            {references.map((r, i) => (
              <div key={i} style={panel}>
                <h3>Torre {String(r.tower)}</h3>

                <strong style={{fontSize: 25}}>
                  {money(r.priceMXN)}
                </strong>

                <p>Precio documental en MXN</p>

                <p style={{marginTop: 14}}>
                  Enganche: {number(commercial.downPaymentPercent)}%
                </p>

                <p>
                  Saldo: {number(commercial.balancePercent)}%
                </p>

                <p style={{marginTop: 12}}>
                  Entrega: {r.deliveryConflict
                    ? "Fecha por confirmar"
                    : String(r.reportedDelivery || "Consultar")}
                </p>
              </div>
            ))}
          </div>

          <p style={{fontSize: 13, opacity: .75, marginTop: 14}}>
            Precios, condiciones, fechas y disponibilidad sujetos
            a confirmación con el desarrollador.
          </p>
        </div>
      )}

    </section>
  );
}
