/* eslint-disable @next/next/no-img-element */
"use client";

import { developmentRange, developmentArea, developmentPriceLabel } from "@/lib/development-reference";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

type Property = {
  id: string;
  title: string;
  city: string;
  location: string | null;
  propertyType: string | null;
  sourceProvider: string | null;
  sourceExternalId: string | null;
  price: string | null;
  currency: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  halfBathrooms: number | null;
  areaInterior: number | null;
  areaTotal: number | null;
  coverImage: string | null;
  developmentDetails?: unknown;
  published: boolean;
  updatedAt: string;
};

const control =
  "min-h-10 rounded-md border border-white/10 bg-[#171717] px-3 text-sm text-white/80 outline-none focus:border-[#b6a078]";

const controlStyle = {
  appearance: "none" as const,
  WebkitAppearance: "none" as const,
  backgroundColor: "#17181a",
  backgroundImage: "none",
  border: "1px solid #303236",
  borderRadius: 5,
  color: "#d4d4d4",
  height: 34,
  minHeight: 34,
  fontSize: 12,
  padding: "0 10px",
  boxShadow: "none",
  colorScheme: "dark" as const,
};

const selectStyle = {
  ...controlStyle,
  paddingRight: 28,
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23b6a078' stroke-width='1.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 8px center",
};

const numberFormat = new Intl.NumberFormat("es-MX", {
  maximumFractionDigits: 2,
});

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeZone: "America/Mexico_City",
});

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function numericPrice(value: string | null) {
  if (!value?.trim()) return null;

  const number = Number(
    value.replace(/,/g, "").trim()
  );

  return Number.isFinite(number) && number >= 0
    ? number
    : null;
}

function formatPrice(value: string | null) {
  const number = numericPrice(value);

  return number === null
    ? value || "N/D"
    : "$" + numberFormat.format(number);
}

function origin(item: Property) {
  return item.sourceProvider === "TOKKO"
    ? "Tokko"
    : "Manual";
}


function isDevelopmentRecord(item: Property): boolean {
  const raw = item.developmentDetails;

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return false;
  }

  const data = raw as Record<string, unknown>;

  return Boolean(
    data.name ||
    data.projectedUnits ||
    Array.isArray(data.inventory)
  );
}

function documentaryPrice(item: Property): number | null {
  if (!isDevelopmentRecord(item)) return null;

  const data = item.developmentDetails as Record<string, unknown>;
  const amount = Number(data.referencePriceFromMXN);

  return data.referencePriceStatus === "DOCUMENTARY_REFERENCE"
    && Number.isFinite(amount)
    && amount > 0
    ? amount
    : null;
}

export default function AdminPropertyInventory({
  items,
}: {
  items: Property[];
}) {
  const [inventorySection, setInventorySection] =
    useState<"ALL" | "PROPERTY" | "DEVELOPMENT">("ALL");

  const developmentCount =
    items.filter(isDevelopmentRecord).length;

  const propertyCount =
    items.length - developmentCount;

  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [currency, setCurrency] = useState("");
  const inventoryParams = useSearchParams();
  const requestedStatus = inventoryParams.get("status");
  const [status, setStatus] = useState(
    requestedStatus === "published" || requestedStatus === "draft"
      ? requestedStatus
      : ""
  );
  const [source, setSource] = useState("");
  const [sort, setSort] = useState("recent");
  const [pageSize, setPageSize] = useState(100);
  const [page, setPage] = useState(1);

  const types = useMemo(
    () => Array.from(
      new Set(
        items.map(item => item.propertyType)
          .filter((value): value is string => Boolean(value))
      )
    ).sort((a, b) => a.localeCompare(b, "es")),
    [items]
  );

  const currencies = useMemo(
    () => Array.from(
      new Set(
        items.map(item => item.currency)
          .filter((value): value is string => Boolean(value))
      )
    ).sort(),
    [items]
  );

  const published = items.filter(
    item => item.published
  ).length;

  const filtered = useMemo(() => {
    const terms = normalize(query)
      .split(/\s+/)
      .filter(Boolean);

    const result = items.filter(item => {
      const development = isDevelopmentRecord(item);

      if (inventorySection === "PROPERTY" && development)
        return false;

      if (inventorySection === "DEVELOPMENT" && !development)
        return false;

      const haystack = normalize([
        item.title,
        item.id,
        item.sourceExternalId,
        item.city,
        item.location,
        item.propertyType,
      ].filter(Boolean).join(" "));

      if (!terms.every(term => haystack.includes(term))) {
        return false;
      }

      if (type && item.propertyType !== type) return false;
      if (currency && item.currency !== currency) return false;
      if (source && origin(item) !== source) return false;
      if (status === "published" && !item.published) return false;
      if (status === "draft" && item.published) return false;

      return true;
    });

    result.sort((a, b) => {
      if (sort === "name") {
        return a.title.localeCompare(b.title, "es")
          || a.id.localeCompare(b.id);
      }

      if (
        currency &&
        (sort === "price-asc" || sort === "price-desc")
      ) {
        const pa = numericPrice(a.price) ?? documentaryPrice(a);
        const pb = numericPrice(b.price) ?? documentaryPrice(b);

        if (pa === null && pb !== null) return 1;
        if (pb === null && pa !== null) return -1;

        if (pa !== null && pb !== null && pa !== pb) {
          return sort === "price-asc"
            ? pa - pb
            : pb - pa;
        }
      }

      const difference =
        new Date(b.updatedAt).getTime() -
        new Date(a.updatedAt).getTime();

      return (
        sort === "oldest"
          ? -difference
          : difference
      ) || a.id.localeCompare(b.id);
    });

    return result;
  }, [items, query, type, currency, status, source, sort, inventorySection]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * pageSize;

  const visible = filtered.slice(
    offset,
    offset + pageSize
  );

  function reset() {
    setQuery("");
    setType("");
    setCurrency("");
    setStatus("");
    setSource("");
    setSort("recent");
    setPage(1);
  }

  return (
    <div className="min-w-0 min-h-0 flex flex-1 flex-col gap-3"
      style={{ minHeight: 0 }}>
      <div className="shrink-0 flex flex-wrap gap-2 text-sm">
        {[
          ["Total", items.length, ""],
          ["Publicadas", published, "published"],
          ["Borradores", items.length - published, "draft"],
        ].map(([label, count, value]) => (
          <button
            key={String(label)}
            type="button"
            onClick={() => {
              setStatus(String(value));
              setPage(1);
            }}
            className={
              "flex items-center gap-3 rounded-md border px-3 py-1 transition " +
              (status === value
                ? "border-[#b6a078]/50 bg-[#b6a078]/10 text-[#d6c3a1]"
                : "border-white/10 bg-white/[0.02] text-white/65 hover:bg-white/5")
            }
          >
            <span className="text-base font-medium tabular-nums">
              {count}
            </span>
            {label}
          </button>
        ))}
      </div>

      <div className="shrink-0 space-y-2 rounded-lg border border-white/10 bg-white/[0.025] p-2"
        style={{ padding: 10 }}>
        <div className="relative">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className="absolute text-white/35"
            style={{
              left: 10,
              top: 9,
              width: 16,
              height: 16,
              pointerEvents: "none",
            }}
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="search"
            style={{
              ...controlStyle,
              width: "100%",
              paddingLeft: 34,
            }}
            aria-label="Buscar propiedades"
            placeholder="Buscar propiedad, referencia o ubicación..."
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setPage(1);
            }}
            className={control + " w-full pl-10"}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <select
            style={selectStyle}
            aria-label="Tipo de propiedad"
            value={type}
            onChange={event => {
              setType(event.target.value);
              setPage(1);
            }}
            className={control + " min-w-0"}
          >
            <option value="">Tipo de propiedad</option>
            {types.map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>

          <select
            style={selectStyle}
            aria-label="Moneda"
            value={currency}
            onChange={event => {
              setCurrency(event.target.value);
              setSort("recent");
              setPage(1);
            }}
            className={control}
          >
            <option value="">Todas las monedas</option>
            {currencies.map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>

          <select
            style={selectStyle}
            aria-label="Publicación"
            value={status}
            onChange={event => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={control}
          >
            <option value="">Todos los estados</option>
            <option value="published">Publicado</option>
            <option value="draft">Borrador</option>
          </select>

          <select
            style={selectStyle}
            aria-label="Origen"
            value={source}
            onChange={event => {
              setSource(event.target.value);
              setPage(1);
            }}
            className={control}
          >
            <option value="">Todos los orígenes</option>
            <option value="Tokko">Tokko</option>
            <option value="Manual">Manual</option>
          </select>

          <button
            type="button"
            onClick={reset}
            style={controlStyle}
            className={control + " hover:bg-white/10"}
          >
            Limpiar filtros
          </button>
        </div>
      </div>

      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-white/50">
          <span className="font-medium text-white">
            {filtered.length}
          </span>{" "}
          propiedades de {items.length}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <select
            style={selectStyle}
            aria-label="Ordenar propiedades"
            value={sort}
            onChange={event => {
              setSort(event.target.value);
              setPage(1);
            }}
            className={control}
          >
            <option value="recent">Más recientes</option>
            <option value="oldest">Más antiguas</option>
            <option value="name">Nombre A–Z</option>
            <option value="price-asc" disabled={!currency}>
              Menor precio
            </option>
            <option value="price-desc" disabled={!currency}>
              Mayor precio
            </option>
          </select>

          <select
            style={selectStyle}
            aria-label="Propiedades por página"
            value={pageSize}
            onChange={event => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            className={control}
          >

              <option value={25}>25 por página</option>
              <option value={50}>50 por página</option>
              <option value={100}>100 por página</option>
              <option value={200}>200 por página</option>
              <option value={Number.MAX_SAFE_INTEGER}>Todas</option>

          </select>
        </div>
      </div>

      <div
        data-inventory-scroll className="min-h-0 flex-1 overflow-auto rounded-lg border border-white/10"
        style={{
          minHeight: 0,
          overflow: "auto",
          scrollbarWidth: "thin",
          scrollbarColor: "#777064 #17181a",
          overscrollBehavior: "contain",
        }}
      >

        <div
          className="flex flex-wrap gap-2 mb-4"
          aria-label="Tipo de inventario"
        >
          {([
            ["ALL", "Todo", items.length],
            ["PROPERTY", "Propiedades", propertyCount],
            ["DEVELOPMENT", "Desarrollos", developmentCount]
          ] as const).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={inventorySection === value}
              onClick={() => {
                setInventorySection(value);
                setType("");
                setPage(1);
              }}
              style={{
                border: inventorySection === value
                  ? "1px solid #b6a078"
                  : "1px solid #303236",
                background: inventorySection === value
                  ? "rgba(182,160,120,0.12)"
                  : "#17181a",
                color: inventorySection === value
                  ? "#d6bf95"
                  : "#d4d4d4",
                borderRadius: 7,
                padding: "10px 16px",
                fontSize: 13,
                cursor: "pointer"
              }}
            >
              {label} ({count})
            </button>
          ))}
        </div>
<table
          className="text-left text-sm"
          style={{
            width: "100%",
            minWidth: 900,
            tableLayout: "fixed",
            borderCollapse: "collapse",
            fontSize: 12,
          }}
        >
          <colgroup>
            <col style={{ width: "8%" }} />
            <col style={{ width: "25%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "10%" }} />
          </colgroup>

          <thead className="uppercase text-white/55"
            style={{
              backgroundColor: "#26282a",
              position: "sticky",
              top: 0,
              zIndex: 10,
              fontSize: 10,
              letterSpacing: "0.04em",
            }}>
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Foto</th>
              <th scope="col" className="px-3 py-2 font-medium">{inventorySection === "DEVELOPMENT" ? "Desarrollo" : "Propiedad / Desarrollo"}</th>
              <th scope="col" className="px-3 py-2 font-medium">Precio</th>
              <th scope="col" className="px-2 py-2 font-medium">{inventorySection === "DEVELOPMENT" ? "Tipologías" : "Rec. / Baños"}</th>
              <th scope="col" className="px-2 py-2 font-medium">Superficie</th>
              <th scope="col" className="px-2 py-2 font-medium">Estado</th>
              <th scope="col" className="px-2 py-2 font-medium">Actualizada</th>
              <th scope="col" className="px-2 py-2 font-medium">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.07]">
            {visible.map(item => (
              <tr
                key={item.id}
                className="transition hover:bg-white/[0.05]"
                style={{
                  height: 60,
                  borderBottom: "1px solid rgba(255,255,255,0.09)",
                }}
              >
                <td className="px-3 py-1 align-middle">
                  <Link href={`/admin?propertyId=${item.id}`}>
                    {item.coverImage ? (
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        loading="lazy"
                        className="rounded-md"
                        style={{
                          display: "block",
                          width: 68,
                          height: 46,
                          maxWidth: 68,
                          maxHeight: 46,
                          objectFit: "cover",
                          borderRadius: 4,
                        }}
                      />
                    ) : (
                      <div className="flex items-center justify-center rounded-md border border-white/10 bg-white/5 text-[10px] text-white/30"
                        style={{
                          width: 68,
                          height: 46,
                          maxWidth: 68,
                        }}>
                        Sin foto
                      </div>
                    )}
                  </Link>
                </td>

                <td className="max-w-[280px] px-3 py-1 align-middle">
                  <Link
                    href={`/admin?propertyId=${item.id}`}
                    title={item.title}
                    className="font-medium text-white hover:text-[#d6c3a1]"
                    style={{
                      display: "block",
                      width: "100%",
                      maxWidth: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontSize: 12,
                      lineHeight: "18px",
                    }}
                  >
                    {item.title.split("|")[0].trim() || item.title}
                  </Link>
                </td>

                <td className="px-3 py-1 align-middle">
                  <p className="break-words font-medium tabular-nums text-white">
                    {isDevelopmentRecord(item)
                      ? documentaryPrice(item) !== null
                        ? developmentPriceLabel(documentaryPrice(item)!)
                        : numericPrice(item.price) !== null && numericPrice(item.price)! > 0
                          ? `Desde ${formatPrice(item.price)}`
                          : "Por confirmar"
                      : formatPrice(item.price)}
                  </p>
                  <p className="text-[11px] text-white/40">
                    {isDevelopmentRecord(item) && documentaryPrice(item) !== null
                      ? "Referencia documental"
                      : item.currency || ""}
                  </p>
                </td>

                <td className="px-2 py-1 align-middle text-white/70">
                  <p className="tabular-nums">
                    {isDevelopmentRecord(item)
                      ? `${developmentRange(item.developmentDetails, "bedrooms") ?? "Pendiente"} / ${developmentRange(item.developmentDetails, "bathrooms") ?? "Pendiente"}`
                      : `${item.bedrooms ?? "—"} / ${item.bathrooms ?? "—"}`}
                  </p>
                  {!isDevelopmentRecord(item) && Boolean(item.halfBathrooms) && (
                    <p className="text-[10px] text-white/40">
                      +{item.halfBathrooms} medio(s)
                    </p>
                  )}
                </td>

                <td className="px-2 py-1 align-middle text-xs text-white/70">
                  <p>
                    {isDevelopmentRecord(item)
                      ? developmentArea(item.developmentDetails) ?? "Por confirmar"
                      : item.areaTotal !== null
                        ? `${numberFormat.format(item.areaTotal)} m²`
                        : "—"}
                  </p>
                  {!isDevelopmentRecord(item) && item.areaInterior !== null && (
                    <p className="text-[10px] text-white/40">
                      {numberFormat.format(item.areaInterior)} interior
                    </p>
                  )}
                </td>

                <td className="px-2 py-1 align-middle">
                  <span className={
                    "inline-flex rounded-full px-2 py-1 text-[10px] " +
                    (item.published
                      ? "bg-emerald-400/10 text-emerald-300"
                      : "bg-amber-400/10 text-amber-200")
                  }>
                    {item.published ? "Publicado" : "Borrador"}
                  </span>
                </td>

                <td className="px-2 py-1 align-middle text-xs text-white/45">
                  {dateFormat.format(new Date(item.updatedAt))}
                </td>

                <td className="px-2 py-1 align-middle">
                  <div className="flex flex-col items-start gap-1">
                    <Link
                      href={`/admin?propertyId=${item.id}`}
                      className="text-xs font-medium text-[#d6c3a1] hover:underline"
                    >
                      Editar
                    </Link>
                    <details className="text-xs text-white/60">
                      <summary className="cursor-pointer hover:text-white">
                        Más
                      </summary>
                      <div className="mt-2 flex flex-col gap-2 pb-1">
                        <Link
                          href={`/properties/${item.id}`}
                          className="hover:text-white"
                        >
                          Vista pública
                        </Link>
                        <Link
                          href={`/admin/public/destinations?propertyId=${item.id}`}
                          className="hover:text-white"
                        >
                          Ver en destinos
                        </Link>
                        <Link
                          href={`/admin/share/${item.id}`}
                          className="text-[#d6c3a1] hover:underline"
                        >
                          Compartir
                        </Link>
                      </div>
                    </details>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {visible.length === 0 && (
          <div className="px-4 py-12 text-center text-sm text-white/45">
            No hay propiedades que coincidan con los filtros.
          </div>
        )}
      </div>

      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 text-xs text-white/50">
        <span>
          {filtered.length ? offset + 1 : 0}–{Math.min(
            offset + pageSize,
            filtered.length
          )} de {filtered.length} propiedades
        </span>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
            className="rounded-md border border-white/10 px-3 py-2 hover:bg-white/5 disabled:opacity-25"
          >
            Anterior
          </button>

          <span>
            {currentPage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage(currentPage + 1)}
            className="rounded-md border border-white/10 px-3 py-2 hover:bg-white/5 disabled:opacity-25"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  );
}
