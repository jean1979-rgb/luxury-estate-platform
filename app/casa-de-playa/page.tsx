export const dynamic = "force-dynamic";
import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import { getCasaDePlayaProperties, getPropertyBadge } from "@/utils/catalog/properties";

export const revalidate = 0;

export default async function CasaDePlayaPage() {
  const properties = await getCasaDePlayaProperties();

  return (
    <main className="min-h-screen bg-black px-6 py-12 text-white md:px-10">
      <div className="mx-auto max-w-7xl">
        <nav aria-label="Navegación" className="mb-10 flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="text-xs uppercase tracking-[0.2em] text-white/50 transition hover:text-white"
          >
            Private Estates
          </Link>
          <span aria-hidden="true" className="text-white/25">/</span>
          <Link
            href="/real-estate"
            className="border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.2em] text-[#d6c3a1] transition hover:bg-white/5"
          >
            ← Volver a Real Estate
          </Link>
        </nav>
        <p className="text-[10px] uppercase tracking-[0.38em] text-white/45">
          Inmobiliaria
        </p>

        <h1 className="mt-4 text-4xl font-light md:text-6xl">
          Casa de Playa
        </h1>

        <p className="mt-4 max-w-3xl text-white/65 md:text-lg">
          Inventario de la inmobiliaria con propiedades propias y de Tokko.
        </p>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {properties.map((p: any) => (
            <PropertyCard
              key={p.id}
              id={p.id}
              title={p.title}
              location={p.location}
              image={p.coverImage}
              badge={getPropertyBadge(p)}
            />
          ))}
        </div>
      </div>
    </main>
  );
}
