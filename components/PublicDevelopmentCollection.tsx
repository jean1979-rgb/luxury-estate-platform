import Link from "next/link";
import { prisma } from "@/lib/prisma";
import PremiumPropertyMap from "@/components/maps/PremiumPropertyMap";
import { getPublicDevelopments } from "@/lib/public-developments";

type Props = {
  destination?: string;
  limit?: number;
  standalone?: boolean;
  city?: string;
};

export default async function PublicDevelopmentCollection({
  destination,
  limit,
  standalone = false,
  city = ""
}: Props) {
  const developments = await getPublicDevelopments(destination);
  const cityName = (value: string | null | undefined) => {
    const name = (value || "").trim();
    if (/acapulco/i.test(name)) return "Acapulco";
    if (/huixquilucan|bosque real/i.test(name)) return "Huixquilucan";
    return name || "Sin ciudad asignada";
  };

  const groups = new Map<string, typeof developments>();

  for (const item of developments) {
    const name = cityName(item.city);
    const group = groups.get(name) || [];
    group.push(item);
    groups.set(name, group);
  }

  const selectedCity = city ? cityName(city) : "";
  const filtered = standalone && selectedCity
    ? groups.get(selectedCity) || []
    : developments;

  const items = limit ? filtered.slice(0, limit) : filtered;

  const covers: Record<string, string> = {
    Acapulco: "/destinations/acapulco.jpg",
    Huixquilucan: "/destinations/huixquilucan.jpg"
  };

  const mapRows = standalone
    ? await prisma.brokerProperty.findMany({
        where: {
          id: { in: items.map(item => item.id) },
          published: true,
          latitude: { not: null },
          longitude: { not: null }
        },
        select: {
          id: true,
          title: true,
          slug: true,
          latitude: true,
          longitude: true,
          city: true,
          location: true,
          coverImage: true
        }
      })
    : [];

  const mapProperties = mapRows.map(row => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    city: cityName(row.city),
    location: row.location || cityName(row.city),
    coverImage: row.coverImage
  })).filter(row =>
    Number.isFinite(row.latitude) &&
    Number.isFinite(row.longitude) &&
    Math.abs(row.latitude) <= 90 &&
    Math.abs(row.longitude) <= 180 &&
    !(row.latitude === 0 && row.longitude === 0)
  );

  if (!items.length && !standalone) return null;

  return (
    <section
      id="desarrollos"
      className="scroll-mt-24 border-t border-white/10 bg-[#090909] px-6 py-16 text-white md:px-10 md:py-24"
    >
      <div className={standalone ? "mx-auto max-w-[1600px]" : "mx-auto max-w-7xl"}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <p className="text-[10px] uppercase tracking-[0.38em] text-[#d6c3a1]">
              Private Estates · Residential Collection
            </p>
            {standalone ? (
              <h1 className="mt-4 font-serif text-5xl font-light md:text-7xl">
                Desarrollos exclusivos
              </h1>
            ) : (
              <h2 className="mt-4 font-serif text-4xl font-light md:text-5xl">
                Desarrollos exclusivos
              </h2>
            )}
            <p className="mt-5 max-w-2xl text-sm leading-7 text-white/60 md:text-base">
              Arquitectura excepcional, residencias extraordinarias
              y una nueva perspectiva del lujo residencial en México.
            </p>
          </div>

          {!standalone && (
            <Link
              href="/desarrollos"
              className="border border-[#d6c3a1]/50 px-5 py-3 text-[10px] uppercase tracking-[0.22em] text-[#d6c3a1] transition hover:bg-[#d6c3a1] hover:text-black"
            >
              Ver todos los desarrollos →
            </Link>
          )}
        </div>

        <div className={standalone
          ? "mt-12 grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
          : "mt-10"}>
          <div className="min-w-0">
            {standalone && selectedCity && (
              <div className="mb-8">
                <Link href="/desarrollos"
                  className="text-xs uppercase tracking-widest text-[#d6c3a1]">
                  ← Todos los destinos
                </Link>
                <h2 className="mt-5 font-serif text-4xl">{selectedCity}</h2>
                <p className="mt-2 text-sm text-white/50">
                  {items.length} desarrollos
                </p>
              </div>
            )}

            {standalone && !selectedCity ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {Array.from(groups.entries())
                  .sort(([a], [b]) => a.localeCompare(b, "es-MX"))
                  .map(([name, group]) => (
                    <Link
                      key={name}
                      href={`/desarrollos?ciudad=${encodeURIComponent(name)}`}
                      className="group relative block h-[320px] lg:h-[480px] overflow-hidden rounded-xl border border-[#d6c3a1]/25 bg-[#111111] transition hover:border-[#d6c3a1]"
                    >
                      {(covers[name] || group.find(item => item.image)?.image) && (
                        <img
                          src={covers[name] || group.find(item => item.image)?.image || ""}
                          alt={name}
                          className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-6">
                        <p className="text-[10px] uppercase tracking-[0.25em] text-[#d6c3a1]">
                          Residential Collection
                        </p>
                        <h2 className="mt-2 font-serif text-3xl lg:text-4xl text-white">{name}</h2>
                        <div className="mt-4 flex items-center justify-between text-sm text-white/80">
                          <span>{group.length} {group.length === 1 ? "desarrollo" : "desarrollos"}</span>
                          <span className="text-[#d6c3a1]">→</span>
                        </div>
                      </div>
                    </Link>
                  ))}
              </div>
            ) : (
        <div className={standalone
          ? "grid gap-5 sm:grid-cols-2"
          : "grid gap-7 md:grid-cols-2 xl:grid-cols-3"}>
          {items.map(item => (
            <Link
              key={item.id}
              href={`/properties/${encodeURIComponent(item.slug)}`}
              className="group block overflow-hidden border border-white/15 bg-[#111111] transition duration-500 hover:-translate-y-1 hover:border-[#d6c3a1]/70"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#191919]">
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                <span className="absolute left-5 top-5 border border-white/25 bg-black/60 px-3 py-2 text-[9px] uppercase tracking-[0.22em] text-[#e7d1a1] backdrop-blur-md">
                  Exclusive Development
                </span>
              </div>

              <div className="p-6 md:p-7">
                <p className="text-[10px] uppercase tracking-[0.24em] text-[#d6c3a1]">
                  {item.location}
                </p>

                <h3 className="mt-3 font-serif text-3xl font-light">
                  {item.title}
                </h3>

                <p className="mt-4 text-sm text-white/70">
                  {item.priceFrom
                    ? `Desde ${new Intl.NumberFormat("es-MX", {
                        style: "currency",
                        currency: "MXN",
                        maximumFractionDigits: 0
                      }).format(item.priceFrom)} MXN`
                    : ""}
                </p>

                {item.priceFrom && (
                  <p className="mt-1 text-[10px] text-white/40">
                    Referencia comercial sujeta a actualización
                  </p>
                )}

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5 text-[10px] uppercase tracking-[0.22em] text-[#d6c3a1]">
                  <span>Explorar desarrollo</span>
                  <span className="transition group-hover:translate-x-1">→</span>
                </div>
              </div>
            </Link>
          ))}
        </div>

            )}

        {!items.length && (
          <p className="mt-10 border border-white/10 p-8 text-white/60">
            Próximamente, nuevas residencias exclusivas.
          </p>
        )}
          </div>

          {standalone && (
            <aside className="min-w-0 lg:sticky lg:top-6">
              <PremiumPropertyMap
                embedded
                key={selectedCity || "all"}
                properties={mapProperties}
                heading={selectedCity || "Explora México"}
                initialCity={selectedCity}
              />
            </aside>
          )}
        </div>
      </div>
    </section>
  );
}
