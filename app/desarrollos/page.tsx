import Link from "next/link";
import PublicDevelopmentCollection from "@/components/PublicDevelopmentCollection";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Desarrollos exclusivos | Private Estates México",
  description: "Descubre nuestra colección de desarrollos residenciales exclusivos en México."
};

export default async function DevelopmentsPage({
  searchParams
}: {
  searchParams: Promise<{ ciudad?: string }>
}) {
  const { ciudad = "" } = await searchParams;
  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-8 md:px-10">
        <Link
          href="/"
          className="text-xs uppercase tracking-[0.32em] text-[#d6c3a1]"
        >
          Private Estates México
        </Link>

        <nav className="flex flex-wrap items-center gap-5 text-sm text-white/70">
          <Link href="/real-estate">Real Estate</Link>
          <Link href="/real-estate#destinations">Destinos</Link>
          <Link href="/desarrollos" className="text-[#d6c3a1]">
            Desarrollos
          </Link>
          <Link href="/mapa" className="text-[#d6c3a1]">Luxury Map ↗</Link>
        </nav>
      </header>

      <PublicDevelopmentCollection standalone city={ciudad} />
    </main>
  );
}
