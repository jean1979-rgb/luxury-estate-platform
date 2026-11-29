import Link from "next/link";

type Props = {
  href: string;
  title: string;
  category: string;
  location?: string | null;
  image?: string | null;
  price?: string | null;
  currency?: string;
  highlights?: string[];
};

export default function ListingCard({
  href,
  title,
  category,
  location,
  image,
  price,
  currency,
  highlights = [],
}: Props) {
  return (
    <Link href={href} className="group block">
      <article className="overflow-hidden rounded-[34px] border border-white/10 bg-[#111111] shadow-[0_20px_80px_rgba(0,0,0,0.35)]">
        <div className="relative h-[460px] overflow-hidden md:h-[540px]">
          {image ? (
            <div
              role="img"
              aria-label={title}
              className="absolute inset-0 bg-cover bg-center transition duration-700 group-hover:scale-105"
              style={{
                backgroundImage: `url("${image}")`,
              }}
            />
          ) : (
            <div className="absolute inset-0 bg-[#161719]" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />

          <div className="absolute left-0 right-0 top-0 flex items-center justify-between p-5">
            <span className="rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[10px] uppercase tracking-[0.28em] text-white/75 backdrop-blur-sm">
              {category}
            </span>

            <span className="text-[10px] uppercase tracking-[0.28em] text-white/75">
              Ver ficha
            </span>
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-6 md:p-7">
            <p className="text-[10px] uppercase tracking-[0.34em] text-[#d8c7a6]">
              Private Estates México
            </p>

            <h2 className="mt-3 text-2xl font-light leading-tight text-white md:text-3xl">
              {title}
            </h2>

            {location && (
              <p className="mt-2 text-sm text-white/65">
                {location}
              </p>
            )}

            {highlights.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/70">
                {highlights.map((value, index) => (
                  <span key={index}>{value}</span>
                ))}
              </div>
            )}

            <p className="mt-5 text-lg font-light text-[#d8c7a6]">
              {price
                ? `${currency || ""} ${price}`.trim()
                : "Precio bajo consulta"}
            </p>

            <div className="mt-6 h-px w-12 bg-white/25 transition duration-500 group-hover:w-20 group-hover:bg-white/60" />
          </div>
        </div>
      </article>
    </Link>
  );
}
