import LuxuryMapFeature from "@/components/LuxuryMapFeature";
import PublicDevelopmentCollection from "@/components/PublicDevelopmentCollection";
import MapDestinationLink from "@/components/maps/MapDestinationLink";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { getPublicHomeHero } from "@/lib/public-home";
import { getPublicDestinations } from "@/lib/public-destinations";
import SeamlessVideoHero from "@/components/SeamlessVideoHero";

const verticals = [
  {
    number: "01",
    name: "Real Estate",
    description: "Extraordinary residences",
    href: "/real-estate",
    active: true,
    wide: true,
  },
  {
    number: "02",
    name: "Yachts",
    description: "Yachts · boats · watercraft",
    href: "/yachts",
    active: true,
  },
  {
    number: "03",
    name: "Aviation",
    description: "Aircraft · helicopters",
    href: "/aviation",
    active: true,
  },
  {
    number: "04",
    name: "Automobiles",
    description: "Performance · collectible cars",
    href: "/automobiles",
    active: true,
  },
  {
    number: "05",
    name: "Motorcycles",
    description: "Exceptional machines",
    href: "/motorcycles",
    active: true,
  },
  {
    number: "06",
    name: "Watches",
    description: "Fine watches · horology",
    href: "/watches",
    active: true,
  },
  {
    number: "07",
    name: "Art & Antiques",
    description: "Art · design · exceptional pieces",
    href: "/art-antiques",
    active: true,
  },
] as const;

export default async function PrivateEstatesHome() {
  const [hero, allDestinations] = await Promise.all([
    getPublicHomeHero(),
    getPublicDestinations(),
  ]);

  const destinations = allDestinations.filter(
    (destination) => destination.status === "published"
  );

  return (
    <main className="min-h-screen bg-[#080808] text-[#f5f1eb]">
      <section className="relative min-h-screen overflow-hidden">

        <div className="absolute inset-0">
          {hero.heroVideoUrl ? (
            <SeamlessVideoHero
              src={hero.heroVideoUrl}
              poster={hero.heroVideoPoster || hero.heroBackgroundImage}
            />
          ) : (
            <div
              className="absolute inset-0 scale-[1.025] bg-cover bg-center"
              style={{
                backgroundImage: "url('/images/acapulco/villa-1.jpg')",
              }}
            />
          )}
        </div>

        <div className="absolute inset-0 bg-black/52" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/88 via-black/58 to-black/32" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/28 via-transparent to-black/58" />

        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1920px] flex-col px-5 py-5 sm:px-7 sm:py-7 md:px-10 lg:py-7 xl:px-14 2xl:px-16">

          <header className="flex items-start justify-between border-b border-white/15 pb-5">
            <div>
              <p
                className="text-[17px] uppercase tracking-[0.30em] text-white"
                style={{ fontFamily: "TrajanPEM, serif" }}
              >
                Private Estates
              </p>

              <p className="mt-1 text-[8px] uppercase tracking-[0.58em] text-white/55">
                México
              </p>
            </div>

            <div className="hidden items-center gap-8 lg:flex">
              <p className="text-[8px] uppercase tracking-[0.38em] text-white/35">
                The Private Estates Collection
              </p>

              <span className="h-px w-14 bg-[#d6c3a1]/45" />

              <p className="text-[8px] uppercase tracking-[0.38em] text-[#d6c3a1]/70">
                Seven Worlds · One Perspective
              </p>
            </div>

              <Link
                href="/desarrollos"
                className="border border-[#d6c3a1]/45 px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-[#d6c3a1] transition hover:bg-[#d6c3a1] hover:text-black"
              >
                Desarrollos
              </Link>
              <Link
                href="/mapa"
                className="inline-flex items-center gap-2 border border-[#c5aa78]/60 px-3 py-2 text-xs uppercase tracking-[0.12em] text-[#d6c3a1] transition hover:bg-[#c5aa78] hover:text-black"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                Luxury Map
              </Link>

            </header>


          <div className="grid flex-1 gap-7 py-6 sm:gap-8 sm:py-7 lg:grid-cols-[0.68fr_1.32fr] lg:gap-14 lg:py-9 xl:grid-cols-[0.62fr_1.38fr] xl:gap-16">

            {/* LEFT */}
            <div className="flex flex-col justify-center lg:border-r lg:border-white/12 lg:pr-12 xl:pr-16">

              <p className="text-[8px] uppercase tracking-[0.45em] text-[#d6c3a1]">
                Private Estates México
              </p>

              <h1
                className="mt-5 text-[44px] font-light leading-[0.88] tracking-[-0.04em] text-white sm:mt-6 sm:text-[54px] lg:mt-7 lg:text-7xl xl:text-8xl 2xl:text-9xl"
                style={{
                  fontFamily: "CormorantPEM, Georgia, serif",
                }}
              >
                A curated
                <br />
                world of
                <br />
                exceptional
                <br />
                assets.
              </h1>

              <p className="mt-5 max-w-[430px] text-[11px] font-light leading-5 text-white/58 sm:mt-6 sm:text-[12px] sm:leading-6 lg:mt-8 xl:text-[13px] xl:leading-7">
                A singular perspective on the world&apos;s most exceptional
                residences, vessels, aircraft, machines, timepieces and works
                of art.
              </p>

              <div className="mt-5 h-px w-16 bg-[#d6c3a1]/55 sm:mt-6 lg:mt-10" />

              <p className="mt-3 text-[8px] uppercase leading-5 tracking-[0.34em] text-white/32 sm:mt-4 lg:mt-5">
                Mexico · Private Access · Curated Selection
              </p>
            </div>

            {/* RIGHT */}
            <div className="flex min-w-0 flex-col justify-center">

              <div className="mb-5 flex items-end justify-between">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.42em] text-white/35">
                    The Collection
                  </p>

                  <p
                    className="mt-2 text-[28px] font-light leading-none text-white/90 xl:text-[32px]"
                    style={{
                      fontFamily: "CormorantPEM, Georgia, serif",
                    }}
                  >
                    Explore the Private Estates universe
                  </p>
                </div>

                <p className="hidden text-right text-[7px] uppercase leading-5 tracking-[0.3em] text-white/25 xl:block">
                  Exceptional assets
                  <br />
                  Singular experiences
                </p>
              </div>

              <div className="grid grid-cols-1 border-l border-t border-white/15 md:grid-cols-2">

                {verticals.map((vertical) => {
                  const card = (
                    <div
                      className={`group relative flex min-h-[104px] flex-col justify-between border-b border-r border-white/15 px-5 py-4 transition duration-500 sm:min-h-[110px] sm:px-6 sm:py-5 lg:min-h-[118px] xl:min-h-[126px] xl:px-7 ${
                        vertical.active
                          ? "bg-white/[0.085] hover:bg-white/[0.14]"
                          : "bg-black/[0.12] hover:bg-white/[0.04]"
                      }`}
                    >
                      {vertical.active && (
                        <div className="absolute inset-x-0 top-0 h-px bg-[#d6c3a1]/80" />
                      )}

                      <div className="flex items-start justify-between">
                        <span
                          className={`text-[8px] tracking-[0.2em] ${
                            vertical.active
                              ? "text-[#d6c3a1]"
                              : "text-white/27"
                          }`}
                        >
                          {vertical.number}
                        </span>

                        <span
                          className={`text-[7px] uppercase tracking-[0.3em] ${
                            vertical.active
                              ? "text-[#d6c3a1]"
                              : "text-white/22"
                          }`}
                        >
                          {vertical.active ? "Explore →" : "Coming Soon"}
                        </span>
                      </div>

                      <div className="mt-5 sm:mt-6">
                        <h2
                          className={`font-light leading-none tracking-[-0.025em] transition ${
                            vertical.active
                              ? "text-[36px] text-white group-hover:text-[#e2d0af] xl:text-[42px]"
                              : "text-[29px] text-white/62 group-hover:text-white/80 xl:text-[33px]"
                          }`}
                          style={{
                            fontFamily: "CormorantPEM, Georgia, serif",
                          }}
                        >
                          {vertical.name}
                        </h2>

                        <p
                          className={`mt-3 text-[8px] uppercase tracking-[0.22em] ${
                            vertical.active
                              ? "text-white/52"
                              : "text-white/28"
                          }`}
                        >
                          {vertical.description}
                        </p>
                      </div>
                    </div>
                  );

                  if (vertical.active && "href" in vertical) {
                    return (
                      <Link
                        key={vertical.name}
                        href={vertical.href}
                        className={
                          "wide" in vertical && vertical.wide
                            ? "md:col-span-2"
                            : ""
                        }
                      >
                        {card}
                      </Link>
                    );
                  }

                  return (
                    <div key={vertical.name} aria-disabled="true">
                      {card}
                    </div>
                  );
                })}

              </div>
            </div>
          </div>


          <LuxuryMapFeature />
<PublicDevelopmentCollection limit={6} />
          {/* ESTATE_PUBLIC_DESTINATIONS */}

          {destinations.length > 0 && (
            <section className="relative my-12 border-t border-white/15 pt-10">

              <p className="text-[9px] uppercase tracking-[0.42em] text-[#d6c3a1]">
                Private Estates Real Estate
              </p>

              <h2
                className="mt-3 text-4xl font-light text-white"
                style={{ fontFamily: "CormorantPEM, Georgia, serif" }}
              >
                Destinos residenciales
              </h2>

              <p className="mt-3 text-sm font-light text-white/55">
                Descubre nuestra selección de destinos y propiedades excepcionales.
              </p>

              <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

                {destinations.map((destination) => (
                  <Link
                    key={destination.href}
                    href={destination.href}
                    className="group relative block min-h-[280px] overflow-hidden border border-white/15"
                  >
                    <img
                      src={destination.image}
                      alt={destination.name}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />

                    <div className="relative flex min-h-[280px] flex-col justify-end p-7">

                      <p className="text-[9px] uppercase tracking-[0.3em] text-[#d6c3a1]">
                        Real Estate Collection
                      </p>

                      <h3
                        className="mt-2 text-4xl font-light text-white"
                        style={{ fontFamily: "CormorantPEM, Georgia, serif" }}
                      >
                        {destination.name}
                      </h3>

                      <p className="mt-3 line-clamp-2 text-xs leading-5 text-white/70">
                        {destination.text}
                      </p>

                      <span className="mt-5 text-[9px] uppercase tracking-[0.25em] text-[#d6c3a1]">
                        Explorar destino →
                      </span>

                    </div>
                  </Link>
                ))}

              </div>
            </section>
          )}

          <footer className="flex items-center justify-between border-t border-white/10 pt-5 text-[7px] uppercase tracking-[0.32em] text-white/28">
            <p>Private Estates México</p>

            <p className="hidden text-[#d6c3a1]/45 md:block">
              Exceptional Assets · Singular Experiences
            </p>

            <p>Mexico</p>
          </footer>

        </div>
      </section>

      <section className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-12">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#b99c68]">
            Private Estates México
          </p>
          <h2 className="mt-3 text-2xl font-light">
            Explora las ubicaciones
          </h2>
        </div>
        <MapDestinationLink />
      </section>
</main>
  );
}
