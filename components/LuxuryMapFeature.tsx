import Link from "next/link";

export default function LuxuryMapFeature() {
  return (
    <section className="relative overflow-hidden border-y border-[#c5aa78]/20 bg-[#0b0d0f] px-6 py-16 text-white md:px-12 md:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.4em] text-[#c5aa78]">
            Private Estates México
          </p>

          <h2 className="mt-5 font-serif text-5xl font-light md:text-7xl">
            Luxury Map
          </h2>

          <h3 className="mt-5 text-2xl font-light text-[#d6c3a1] md:text-3xl">
            Descubre el México más exclusivo.
          </h3>

          <p className="mt-6 max-w-xl text-sm leading-8 text-white/60 md:text-base">
            Explora nuestra colección privada de residencias
            extraordinarias y desarrollos exclusivos en los
            destinos más privilegiados de México.
          </p>

          <Link
            href="/mapa"
            className="mt-9 inline-flex items-center gap-8 border border-[#c5aa78] px-7 py-5 text-xs uppercase tracking-[0.24em] text-[#d6c3a1] transition hover:bg-[#c5aa78] hover:text-black"
          >
            Explorar Luxury Map
            <span>→</span>
          </Link>

          <p className="mt-6 text-[10px] uppercase tracking-[0.2em] text-white/40">
            Residencias · Desarrollos · Destinos
          </p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-[#c5aa78]/30 bg-[#111]">
          <iframe
            src="/mapa"
            title="Luxury Map de Private Estates México"
            loading="lazy"
            className="pointer-events-none h-[400px] w-full border-0 md:h-[470px]"
            tabIndex={-1}
          />

          <Link
            href="/mapa"
            aria-label="Abrir Luxury Map"
            className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/90 via-transparent to-transparent p-7"
          >
            <span className="border border-[#c5aa78] bg-black/80 px-6 py-4 text-[10px] uppercase tracking-[0.24em] text-[#d6c3a1] backdrop-blur">
              Abrir mapa interactivo ↗
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
