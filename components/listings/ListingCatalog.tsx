import type { ListingCategory } from "@/lib/listings/categories";
import { listingCategoryPath } from "@/lib/listings/category-routes";
import {
  PUBLIC_CATEGORY_CONFIG,
  publicCategoryLabel,
  listingHighlights,
} from "@/lib/listings/public-category-config";
import Link from "next/link";
import ListingCard from "@/components/listings/ListingCard";
import { getPublishedListings } from "@/lib/listings/public-listings";

export default async function ListingCatalog({
  category,
}: {
  category: ListingCategory;
}) {
  const config = PUBLIC_CATEGORY_CONFIG[category];
  const categoryLabel = publicCategoryLabel(category);
  const basePath = listingCategoryPath(category);
  const items = await getPublishedListings(category);

  return (
    <main className="min-h-screen bg-black px-6 py-12 text-white md:px-10">
      <div className="mx-auto max-w-[1680px]">

        <Link
          href="/"
          className="inline-flex border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-black"
        >
          Volver al inicio
        </Link>

        <header className="mt-16 border-b border-white/10 pb-12 md:mt-24">
          <p className="text-[10px] uppercase tracking-[0.38em] text-[#d8c7a6]">
            Private Estates México
          </p>

          <h1 className="mt-5 text-5xl font-light leading-tight md:text-7xl">
            {categoryLabel}
          </h1>

          <p className="mt-6 max-w-2xl text-sm leading-7 text-white/65 md:text-lg">
            {config.description}
          </p>
        </header>

        <section className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xs uppercase tracking-[0.32em] text-[#d8c7a6]">
              {config.collection}
            </h2>

            {items.length > 0 && (
<p className="text-sm text-white/45">
              {items.length} activos disponibles
            </p>
)}
          </div>

          {items.length > 0 ? (
            <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <ListingCard
                  key={item.id}
                  href={`${basePath}/${encodeURIComponent(item.id)}`}
                  title={item.title}
                  category={categoryLabel}
                  location={item.location}
                  image={item.coverImage}
                  price={item.price}
                  currency={item.currency}
                  highlights={listingHighlights(category, item.specifications)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-[32px] border border-white/10 bg-white/[0.03] px-8 py-20 text-center">
              <p className="text-xs uppercase tracking-[0.3em] text-[#d8c7a6]">
                Private Collection
              </p>

              <h3 className="mt-5 text-2xl font-light md:text-3xl">
                Próximamente
              </h3>

              <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-white/55">
                {config.emptyMessage}
              </p>
            </div>
          )}
        </section>

        <footer className="mt-24 border-t border-white/10 py-8 text-xs uppercase tracking-[0.3em] text-white/35">
          Private Estates México · {categoryLabel}
        </footer>

      </div>
    </main>
  );
}
