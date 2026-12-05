export const dynamic = "force-dynamic";

import Link from "next/link";
import LogoutButton from "@/components/auth/LogoutButton";
import AdminPropertyInventory from "@/components/admin/AdminPropertyInventory";
import { prisma } from "@/lib/prisma";

export default async function AdminPropertiesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const initialStatus =
    params.status === "published" || params.status === "draft"
      ? params.status
      : "";
  const items = await prisma.brokerProperty.findMany({
    orderBy: [
      { updatedAt: "desc" },
      { id: "asc" },
    ],
    select: {
      id: true,
      title: true,
      city: true,
      location: true,
      propertyType: true,
      sourceProvider: true,
      sourceExternalId: true,
      price: true,
      currency: true,
      bedrooms: true,
      bathrooms: true,
      halfBathrooms: true,
      areaInterior: true,
      areaTotal: true,
      coverImage: true,
      developmentDetails: true,
      published: true,
      updatedAt: true,
    },
  });

  return (
    <section data-inventory-viewport className="min-w-0 flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-hidden"
      style={{
        padding: "16px 18px",
        boxSizing: "border-box",
      }}>
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.28em] text-[#b6a078]">
            Private Estates México
          </p>
          <h2 className="font-light text-white"
            style={{ fontSize: 23, marginTop: 3 }}>
            Real Estate
          </h2>
          <p className="mt-1 text-sm text-white/45">
            Inventario de propiedades y desarrollos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/brokers"
            className="rounded-md border border-white/10 px-3 py-2.5 text-xs text-white/65 hover:bg-white/5"
          >
            Brokers
          </Link>

          <Link
            href="/admin/public"
            className="rounded-md border border-white/10 px-3 py-2.5 text-xs text-white/65 hover:bg-white/5"
          >
            Capa pública
          </Link>

          <Link
            href="/admin/editor"
            className="transition"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 36,
              padding: "0 14px",
              backgroundColor: "#b6a078",
              color: "#111214",
              borderRadius: 5,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            + Nueva propiedad
          </Link>

          <LogoutButton />
        </div>
      </header>

      <AdminPropertyInventory
        key={initialStatus}
        items={items.map(item => ({
          ...item,
          updatedAt: item.updatedAt.toISOString(),
        }))}
      />
    </section>
  );
}
