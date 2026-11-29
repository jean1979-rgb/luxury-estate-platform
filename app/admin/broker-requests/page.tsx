"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

type RequestRow = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  businessName?: string | null;
  city?: string | null;
  message?: string | null;
  status: string;
  createdAt: string;
};

const statusLabels: Record<string, string> = {
  PENDING: "Pendiente historica",
  APPROVED: "Aprobada",
  REJECTED: "Rechazada",
};

export default function BrokerRequestsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Consultando historial...</p>}>
      <BrokerRequestsContent />
    </Suspense>
  );
}

function BrokerRequestsContent() {
  const [allItems, setItems] = useState<RequestRow[]>([]);
  const searchParams = useSearchParams();
  const pendingOnly = searchParams.get("status") === "PENDING";
  const items = pendingOnly
    ? allItems.filter(item => item.status === "PENDING")
    : allItems;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadHistory() {
      try {
        const response = await fetch(
          "/api/admin/broker-requests",
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("No fue posible consultar el historial.");
        }

        const data = await response.json();

        const rows = Array.isArray(data)
          ? data
          : data.items ?? data.requests;

        if (!Array.isArray(rows)) {
          throw new Error("Formato de historial no reconocido.");
        }

        if (!controller.signal.aborted) {
          setItems(rows);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("No fue posible consultar el historial.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadHistory();

    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 md:p-8 text-neutral-100">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#C5A572]">
            Private Estates Mexico
          </p>

          <h1 className="mt-2 text-2xl font-semibold">
            Historial de solicitudes
          </h1>

          <p className="mt-2 text-sm text-neutral-400">
            Registro anterior de solicitudes de acceso.
          </p>
        </div>

        <Link
          href="/admin/brokers"
          className="rounded-lg border border-[#C5A572]/40 px-4 py-2 text-sm text-[#C5A572]"
        >
          Administrar cuentas
        </Link>
      </header>

      <section className="rounded-xl border border-[#C5A572]/30 bg-neutral-900 p-5">
        <p className="text-sm font-medium text-[#C5A572]">
          Archivo historico - Solo lectura
        </p>

        <p className="mt-2 text-sm leading-relaxed text-neutral-400">
          Las solicitudes anteriores se conservan para consulta.
          El registro de nuevos usuarios se realiza mediante
          registro directo, verificacion de correo y
          autorizacion administrativa.
        </p>
      </section>

      {loading && (
        <p className="text-sm text-neutral-400">
          Consultando historial...
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-900 p-4 text-sm text-red-400">
          {error}
        </p>
      )}

      {!loading && !error && (
        <section className="space-y-4">
          <p className="text-sm text-neutral-400">
            {items.length} solicitudes históricas {pendingOnly ? "pendientes" : ""}
          </p>

          {pendingOnly && (
            <Link
              href="/admin/broker-requests"
              className="text-sm text-[#C5A572] hover:underline"
            >
              Ver todas las solicitudes
            </Link>
          )}

          {items.length === 0 && (
            <div className="rounded-xl border border-neutral-800 p-8 text-center text-neutral-400">
              No existen solicitudes historicas.
            </div>
          )}

          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-neutral-800 bg-neutral-900 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">
                    {item.name}
                  </h2>

                  <p className="mt-1 break-all text-sm text-neutral-400">
                    {item.email}
                  </p>
                </div>

                <span className="rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300">
                  {statusLabels[item.status] ?? item.status}
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-neutral-500">Empresa</dt>
                  <dd>{item.businessName || "Sin registro"}</dd>
                </div>

                <div>
                  <dt className="text-neutral-500">Telefono</dt>
                  <dd>{item.phone || "Sin registro"}</dd>
                </div>

                <div>
                  <dt className="text-neutral-500">Ciudad</dt>
                  <dd>{item.city || "Sin registro"}</dd>
                </div>

                <div>
                  <dt className="text-neutral-500">Fecha</dt>
                  <dd>
                    {new Date(item.createdAt).toLocaleDateString("es-MX")}
                  </dd>
                </div>
              </dl>

              {item.message && (
                <div className="mt-4 border-t border-neutral-800 pt-4">
                  <p className="text-xs text-neutral-500">
                    Mensaje original
                  </p>

                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-neutral-300">
                    {item.message}
                  </p>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
