import PublicDevelopmentCollection from "@/components/PublicDevelopmentCollection";
import MapDestinationLink from "@/components/maps/MapDestinationLink";
export const dynamic = "force-dynamic";
import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import {
  getCasaDePlayaProperties,
  getPropertyBadge,
  type PropertyZone,
} from "@/utils/catalog/properties";
import { ACAPULCO_SALE_PAGE_COPY } from "@/lib/acapulco-editorial";
import { getPublicPartners } from "@/lib/public-partners";
import { getPublicExperiences } from "@/lib/public-experiences";
import { prisma } from "@/lib/prisma";
import SeamlessVideoHero from "@/components/SeamlessVideoHero";

function getZoneTitle(zone: PropertyZone) {
  if (zone === "playa") return "Beachfront residences";
  if (zone === "real-diamante") return "Real Diamante";
  return "Las Brisas & hillside estates";
}

function getZoneDescription(zone: PropertyZone) {
  if (zone === "playa") {
    return "Residencias frente al mar con acceso directo a playa, horizonte abierto y una lectura más pura del lujo costero.";
  }
  if (zone === "real-diamante") {
    return "Propiedades dentro del corredor más contemporáneo y aspiracional de Acapulco, donde el destino se siente más actual y expansivo.";
  }
  return "Residencias elevadas con privacidad, terrazas dominantes y una relación más icónica con la bahía.";
}

type SearchParams = Promise<{
  zone?: string;
}>;

const COLLECTIONS: Array<{
  zone: PropertyZone;
  title: string;
  description: string;
  href: string;
  image: string;
}> = ACAPULCO_SALE_PAGE_COPY.collections.map((item: any) => ({
  zone: item.zone as PropertyZone,
  title: item.title,
  description: item.description,
  href: `/acapulco?zone=${item.zone}`,
  image: item.image,
}));

export default async function AcapulcoPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const destination = await prisma.publicDestination.findUnique({
    where: { slug: "acapulco" },
  });

  const properties = await getCasaDePlayaProperties();
  const luxuryPartners = await getPublicPartners();
  const experiences = await getPublicExperiences();
  const params = (await searchParams) ?? {};
  const requestedZone = String(params.zone || "").trim();

  const activeZone = COLLECTIONS.some((item: any) => item.zone === requestedZone)
    ? (requestedZone as PropertyZone)
    : null;

  const filtered = activeZone
    ? properties.filter((item: any) => item.zone === activeZone)
    : [];

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="absolute left-6 top-8 z-30 md:left-10">
        <Link
          href="/"
          className="inline-flex border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-black"
        >
          Volver al inicio
        </Link>
      </div>

      <div>
        {destination?.heroVideoUrl ? (
          <section className="relative -mt-12 h-[100svh] min-h-[760px] w-full overflow-hidden bg-black">
            <SeamlessVideoHero
              src={destination.heroVideoUrl}
              poster={destination.heroVideoPoster || destination.heroImage || undefined}
            />

            <div className="absolute inset-0 bg-black/20" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

            <div className="relative z-10 flex h-full max-w-7xl flex-col justify-center px-8 pt-28 pb-28 md:px-20 md:pt-32 md:pb-56">
              <p className="text-[10px] uppercase tracking-[0.38em] text-[#e7d1a1]">
                {destination.heroEyebrow || "Destination"}
              </p>

              <h1 className="mt-5 font-serif text-5xl font-light leading-none tracking-[-0.05em] text-white md:text-7xl">
                {destination.heroTitle || "Acapulco"}
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-white/78 md:text-xl">
                {destination.heroSubtitle || ACAPULCO_SALE_PAGE_COPY.intro}
              </p>
            </div>
          <div className="absolute bottom-0 left-0 right-0 z-20 grid grid-cols-3 border-t border-white/10 bg-black/50 backdrop-blur-xl">
              <a href="#collections" className="border-r border-white/10 px-3 py-4 transition hover:bg-white/5 md:px-20 md:py-8">
                <p className="text-[10px] uppercase tracking-[0.34em] text-white/70">Colecciones</p>
                <p className="mt-2 hidden max-w-xs text-sm leading-6 text-white/55 md:block">Explora nuestras colecciones más exclusivas. →</p>
              </a>
              <a href="#partners" className="border-r border-white/10 px-3 py-4 transition hover:bg-white/5 md:px-8 md:py-8">
                <p className="text-[10px] uppercase tracking-[0.34em] text-white/70">Partners</p>
                <p className="mt-2 hidden max-w-xs text-sm leading-6 text-white/55 md:block">Arquitectura, hospitalidad y marcas que definen el estilo de vida del destino. →</p>
              </a>
              <a href="#experiences" className="px-3 py-4 transition hover:bg-white/5 md:px-8 md:py-8">
                <p className="text-[10px] uppercase tracking-[0.34em] text-white/70">Experiencias</p>
                <p className="mt-2 hidden max-w-xs text-sm leading-6 text-white/55 md:block">Vive Acapulco más allá de lo extraordinario. →</p>
              </a>
            </div>
          </section>
        ) : (
          <>
            <p className="text-[10px] uppercase tracking-[0.38em] text-white/45">
              Destination
            </p>

            <h1 className="mt-4 text-4xl font-light md:text-6xl">Acapulco</h1>

            <p className="mt-4 max-w-4xl text-white/65 md:text-lg">
              {ACAPULCO_SALE_PAGE_COPY.intro}
            </p>
          </>
        )}

        <PublicDevelopmentCollection destination="acapulco" />
        <div id="collections" className="mx-auto mt-16 grid max-w-7xl gap-4 px-6 md:grid-cols-2 md:px-10">
          <Link
            href="/acapulco"
            className="group relative overflow-hidden rounded-[30px] border border-white/12 bg-white px-7 py-8 text-black transition hover:scale-[1.01] hover:shadow-[0_20px_80px_rgba(255,255,255,0.08)]"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-white via-white to-[#f3eee6]" />
            <div className="relative">
              <p className="text-[10px] uppercase tracking-[0.34em] text-black/45">
                Active Collection
              </p>
              <h2 className="mt-3 text-3xl font-light md:text-4xl">
                Residencias en venta
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-black/65 md:text-base">
                {ACAPULCO_SALE_PAGE_COPY.saleCard}
              </p>
              <div className="mt-6 inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-black/55">
                <span>Explorar venta</span>
                <span className="transition group-hover:translate-x-1">→</span>
              </div>
            </div>
          </Link>

          <Link
            href="/acapulco/rentals"
            className="group relative overflow-hidden rounded-[30px] border border-white/12 bg-white/[0.04] px-7 py-8 text-white transition hover:scale-[1.01] hover:border-white/20 hover:bg-white/[0.07]"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.04] via-transparent to-white/[0.02]" />
            <div className="relative">
              <p className="text-[10px] uppercase tracking-[0.34em] text-white/38">
                Secondary Collection
              </p>
              <h2 className="mt-3 text-3xl font-light md:text-4xl">
                Private rentals
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-white/60 md:text-base">
                {ACAPULCO_SALE_PAGE_COPY.rentalsCard}
              </p>
              <div className="mt-6 inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-white/45">
                <span>Explorar rentals</span>
                <span className="transition group-hover:translate-x-1">→</span>
              </div>
            </div>
          </Link>
        </div>

        {!activeZone && (
          <div className="mt-14">
            <div className="max-w-3xl">
              <p className="text-[10px] uppercase tracking-[0.35em] text-white/35">
                Collections
              </p>

              <h2 className="mt-3 text-2xl font-light md:text-4xl">
                {ACAPULCO_SALE_PAGE_COPY.collectionsTitle}
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/55 md:text-base">
                {ACAPULCO_SALE_PAGE_COPY.collectionsSubtitle}
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {COLLECTIONS.map((item: any) => (
                <Link
                  key={item.zone}
                  href={item.href}
                  className="group relative flex min-h-[340px] overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.03]"
                >
                  <div
                    className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105"
                    style={{ backgroundImage: `url("${item.image}")` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10" />
                  <div className="relative mt-auto p-7 md:p-8">
                    <p className="text-[10px] uppercase tracking-[0.34em] text-white/45">
                      Signature collection
                    </p>

                    <h3 className="mt-3 text-2xl font-light md:text-3xl">
                      {item.title}
                    </h3>

                    <p className="mt-3 max-w-xl text-sm leading-7 text-white/65 md:text-base">
                      {item.description}
                    </p>

                    <div className="mt-6 inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-white/55">
                      <span>Explorar colección</span>
                      <span className="transition group-hover:translate-x-1">→</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

          <section id="experiences" className="mt-16 scroll-mt-28 border-t border-white/10 pt-16">
            <div className="max-w-3xl">
              <p className="text-[10px] uppercase tracking-[0.35em] text-white/35">
                Lifestyle
              </p>

              <h2 className="mt-3 text-2xl font-light md:text-4xl">
                Lifestyle en Acapulco
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/55 md:text-base">
                No solo importa qué propiedad compras, sino qué vida puedes construir alrededor de ella: escena social, hospitalidad, gastronomía y experiencias que elevan la permanencia.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {experiences.slice(0, 3).map((item: any) => (
                <Link
                  key={item.slug || item.title}
                  href={`/experiences/${item.slug || item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  className="group relative flex min-h-[340px] overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.03]"
                >
                  <div
                    className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105"
                    style={{ backgroundImage: `url("${item.coverImage || ""}")` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/10" />
                  <div className="relative mt-auto p-7 md:p-8">
                    <p className="text-[10px] uppercase tracking-[0.34em] text-white/45">
                      {item.eyebrow}
                    </p>

                    <h3 className="mt-3 text-2xl font-light md:text-3xl">
                      {item.title}
                    </h3>

                    <p className="mt-3 max-w-xl text-sm leading-7 text-white/65 md:text-base">
                      {item.text}
                    </p>

                    <div className="mt-6 inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-white/55">
                      <span>Explorar experience</span>
                      <span className="transition group-hover:translate-x-1">→</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section id="partners" className="mt-16 scroll-mt-28 border-t border-white/10 pt-16">
            <div className="max-w-3xl">
              <p className="text-[10px] uppercase tracking-[0.35em] text-white/35">
                Destination Ecosystem
              </p>

              <h2 className="mt-3 text-2xl font-light md:text-4xl">
                Ecosistema del destino
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/55 md:text-base">
                Acapulco se entiende mejor cuando se lee a través de sus aliados: lugares que estructuran deseo, pertenencia y estilo de vida alrededor del destino.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {luxuryPartners.slice(0, 3).map((partner: any) => (
                <Link
                  key={partner.slug || partner.name}
                  href={`/partners/${partner.slug || partner.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`}
                  className="group relative flex min-h-[340px] overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.03]"
                >
                  <div
                    className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105"
                    style={{ backgroundImage: `url("${partner.coverImage || ""}")` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/10" />
                  <div className="relative mt-auto p-7 md:p-8">
                    <p className="text-[10px] uppercase tracking-[0.34em] text-white/45">
                      {partner.category}
                    </p>

                    <h3 className="mt-3 text-2xl font-light md:text-3xl">
                      {partner.name}
                    </h3>

                    <p className="mt-3 max-w-xl text-sm leading-7 text-white/65 md:text-base">
                      {partner.note}
                    </p>

                    <div className="mt-6 inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-white/55">
                      <span>Explorar partner</span>
                      <span className="transition group-hover:translate-x-1">→</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          </div>
        )}

        {activeZone && (
          <section className="mt-16">
            <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-3xl">
                <p className="text-[10px] uppercase tracking-[0.35em] text-white/35">
                  Results
                </p>

                <h2 className="mt-3 text-2xl font-light md:text-4xl">
                  {getZoneTitle(activeZone)}
                </h2>

                <p className="mt-3 text-sm leading-7 text-white/55 md:text-base">
                  {getZoneDescription(activeZone)}
                </p>
              </div>

              <Link
                href="/acapulco"
                className="inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-white/55 transition hover:text-white"
              >
                <span>Volver a colecciones</span>
                <span>←</span>
              </Link>
            </div>

            {filtered.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((p: any) => (
                  <PropertyCard
                    key={p.id}
                    id={p.id}
                    slug={p.slug}
                    title={p.title}
                    location={p.location}
                    image={p.coverImage}
                    badge={getPropertyBadge(p)}
                    eyebrow="Private Listing"
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-[28px] border border-white/10 bg-white/[0.03] px-6 py-10 text-white/60">
                {ACAPULCO_SALE_PAGE_COPY.emptyState}
              </div>
            )}
          </section>
        )}
      </div>

      <section className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-12">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#b99c68]">
            Private Estates México
          </p>
          <h2 className="mt-3 text-2xl font-light">
            Explora las ubicaciones
          </h2>
        </div>
        <MapDestinationLink city="Acapulco" />
      </section>
</main>
  );
}
