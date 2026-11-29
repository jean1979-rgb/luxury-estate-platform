export const dynamic = "force-dynamic";

import Link from "next/link";
import { listingCategoryPath } from "@/lib/listings/category-routes";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const sections = [
  {
    title: "Inventario inmobiliario",
    description: "Consultar y administrar propiedades.",
    href: "/admin/properties",
  },
  {
    title: "Editor inmobiliario",
    description: "Editar propiedades y utilizar las herramientas existentes.",
    href: "/admin/editor",
  },
  {
    title: "Brokers y permisos",
    description: "Administrar cuentas y permisos de publicación.",
    href: "/admin/brokers",
  },
  {
    title: "Solicitudes",
    description: "Revisar solicitudes de acceso.",
    href: "/admin/broker-requests",
  },
  {
    title: "Capa pública",
    description: "Home, navegación, destinos, partners y experiencias.",
    href: "/admin/public",
  },
];

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ propertyId?: string }>;
}) {
  const params = await searchParams;

  if (params.propertyId) {
    redirect(`/admin/editor?propertyId=${encodeURIComponent(params.propertyId)}`);
  }

  const session = await auth();

  if (!session?.user) {
    redirect("/broker/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/broker/properties");
  }

  const [total, published, brokers, pendingRequests] = await Promise.all([
    prisma.brokerProperty.count(),
    prisma.brokerProperty.count({ where: { published: true } }),
    prisma.user.count({ where: { role: "BROKER" } }),
    prisma.brokerAccessRequest.count({ where: { status: "PENDING" } }),
  ]);

  const metrics = [
    { label: "Propiedades", value: total, href: "/admin/properties" },
    { label: "Publicadas", value: published, href: "/admin/properties?status=published" },
    { label: "No publicadas", value: total - published, href: "/admin/properties?status=draft" },
    { label: "Brokers", value: brokers, href: "/admin/brokers" },
    { label: "Solicitudes históricas pendientes", value: pendingRequests, href: "/admin/broker-requests?status=PENDING" },
  ];

  const categories = [
  { label: "Real Estate", href: "/admin/properties" },
  { label: "Yachts", href: listingCategoryPath("YACHTS", "admin") },
  { label: "Aviation", href: listingCategoryPath("AVIATION", "admin") },
  { label: "Automobiles", href: listingCategoryPath("AUTOMOBILES", "admin") },
  { label: "Motorcycles", href: listingCategoryPath("MOTORCYCLES", "admin") },
  { label: "Watches", href: listingCategoryPath("WATCHES", "admin") },
  { label: "Art & Antiques", href: listingCategoryPath("ART_ANTIQUES", "admin") },
];

  return (
    <main className="min-h-screen bg-[#0b0c0e] text-white">
      <div className="mx-auto w-full max-w-[1500px]">

        

        <div className="min-w-0 flex-1 px-5 py-9 md:px-10 lg:px-12">
          <header className="border-b border-white/10 pb-8">
            <p className="text-[11px] uppercase tracking-[0.3em] text-[#d6c3a1]">
              Private Estates México
            </p>
            <h1 className="mt-4 text-3xl font-light tracking-wide md:text-4xl">
              Panel de administración
            </h1>
            <p className="mt-3 text-sm text-white/45">
              Control general de la plataforma
            </p>
          </header>

          <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {metrics.map((metric) => (
              <Link
                key={metric.label}
                href={metric.href}
                className="group relative block rounded-xl border border-white/10 bg-[#161719] p-5 transition hover:border-[#d6c3a1]/60 hover:bg-[#d6c3a1]/5 focus-visible:outline-2 focus-visible:outline-[#d6c3a1]"
              >
                <p className="text-xs text-white/45">{metric.label}</p>
                <p className="mt-4 text-3xl font-light text-[#d6c3a1]">
                  {metric.value}
                </p>
                <span aria-hidden="true" className="absolute bottom-5 right-5 text-[#d6c3a1]/50 transition group-hover:translate-x-1 group-hover:text-[#d6c3a1]">→</span>
              </Link>
            ))}
          </section>

          <div className="mt-12 flex items-center justify-between gap-4">
            <h2 className="text-xl font-light">Administración</h2>
            <span className="text-xs text-white/35">
              Herramientas disponibles
            </span>
          </div>

          <section className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sections.map((section) => (
              <Link
                key={section.href}
                href={section.href}
                className="group rounded-2xl border border-white/10 bg-[#161719] p-6 transition hover:border-[#d6c3a1]/50"
              >
                <h3 className="text-base text-[#e3d1af]">
                  {section.title}
                </h3>
                <p className="mt-3 min-h-12 text-sm leading-6 text-white/45">
                  {section.description}
                </p>
                <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-[#cbb58c]">
                  Abrir →
                </p>
              </Link>
            ))}
          </section>

          <section className="mt-12 rounded-2xl border border-white/10 bg-[#161719] p-6">
            <h2 className="text-lg font-light text-[#e3d1af]">
              Categorías de activos
            </h2>
            <p className="mt-2 text-sm text-white/45">
              Administra los inventarios de las siete categorías desde sus espacios independientes.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {categories.map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  className="group rounded-xl border border-white/10 bg-black/20 p-4 transition hover:border-[#d6c3a1]/50 hover:bg-white/5"
                >
                  <p className="text-sm text-white/85">
                    {label}
                  </p>
                  <p className="mt-2 text-[11px] text-[#cbb58c]/75">
                    Abrir inventario →
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
