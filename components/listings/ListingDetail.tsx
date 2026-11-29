import IntelligencePageTracker from "@/components/intelligence/IntelligencePageTracker";
import PublicConciergeInquiry from "@/components/concierge/PublicConciergeInquiry";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Gallery from "@/components/Gallery";
import ContactCTA from "@/components/ContactCTA";
import { Viewer360Stage } from "@/modules/viewer360";
import {
  CATEGORY_CONFIG,
  type ListingCategory,
} from "@/lib/listings/categories";
import { listingCategoryPath } from "@/lib/listings/category-routes";
import {
  PUBLIC_CATEGORY_CONFIG,
  publicCategoryLabel,
} from "@/lib/listings/public-category-config";
import { getPublishedListing } from "@/lib/listings/public-listings";
import { readYachtScenes360 } from "@/lib/listings/yacht-scenes360";
import { supportsListingScenes360 } from "@/lib/listings/category-routes";

export async function getListingMetadata(
  category: ListingCategory,
  id: string
): Promise<Metadata> {
  const item = await getPublishedListing(category, id);

  if (!item) {
    return {
      title: "Activo no disponible",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${item.title} | Private Estates México`,
    description:
      item.description?.slice(0, 160) ||
      `Private Estates México · ${publicCategoryLabel(category)}`,
    alternates: {
      canonical: `https://privateestatesmexico.com${listingCategoryPath(category)}/${encodeURIComponent(id)}`,
    },
  };
}

function galleryImages(
  gallery: unknown,
  cover: string | null
): string[] {
  const images: string[] = [];

  if (cover?.startsWith("https://")) {
    images.push(cover);
  }

  if (Array.isArray(gallery)) {
    for (const photo of gallery) {
      if (
        photo &&
        typeof photo === "object" &&
        typeof photo.url === "string" &&
        photo.url.startsWith("https://")
      ) {
        images.push(photo.url);
      }
    }
  }

  return [...new Set(images)];
}

function technicalSpecifications(
  category: ListingCategory,
  input: unknown
) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return [];
  }

  const specs = input as Record<string, unknown>;

  return CATEGORY_CONFIG[category].fields.flatMap((field) => {
    if (["serialNumber", "registration"].includes(field.key)) {
      return [];
    }

    const value = specs[field.key];

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return [{
        key: field.key,
        label: field.label,
        value: value.trim(),
      }];
    }

    if (
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      return [{
        key: field.key,
        label: field.label,
        value: String(value),
      }];
    }

    return [];
  });
}

export default async function ListingDetail({
  category,
  id,
}: {
  category: ListingCategory;
  id: string;
}) {
  const config = PUBLIC_CATEGORY_CONFIG[category];
  const categoryLabel = publicCategoryLabel(category);
  const basePath = listingCategoryPath(category);
  const item = await getPublishedListing(category, id);

  if (!item) {
    notFound();
  }

  const images = galleryImages(
    item.gallery,
    item.coverImage
  );

  const specs = technicalSpecifications(
    category,
    item.specifications
  );

  const scenes = supportsListingScenes360(category)
    ? readYachtScenes360(item.specifications)
    : [];

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <IntelligencePageTracker
        pageKind="ASSET"
        category={category}
        listingId={item.id}
      />
      <div className="mx-auto max-w-[1680px] px-5 py-10 md:px-10 lg:px-14">

        <nav aria-label="Navegación de colección" className="flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.2em] text-white/50">
          <Link href="/" className="hover:text-white">
            Private Estates
          </Link>

          <span>/</span>

          <Link
            href={basePath}
            className="border border-white/20 px-4 py-2 text-[#d6c3a1] transition hover:border-[#d6c3a1]/60 hover:bg-white/5"
          >
            ← Volver a {categoryLabel}
          </Link>
        </nav>

        <header className="mt-12 border-b border-white/10 pb-10 md:mt-20">
          <p className="text-[10px] uppercase tracking-[0.38em] text-[#d6c3a1]">
            {config.collection}
          </p>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1
                className="text-4xl font-light leading-tight md:text-6xl xl:text-7xl"
                style={{
                  fontFamily: "CormorantPEM, Georgia, serif",
                }}
              >
                {item.title}
              </h1>

              {item.location && (
                <p className="mt-4 text-sm text-white/60 md:text-lg">
                  {item.location}
                </p>
              )}
            </div>

            <p className="text-xl font-light text-[#d6c3a1] md:text-3xl">
              {item.price
                ? `${item.currency} ${item.price}`
                : "Precio bajo consulta"}
            </p>
          </div>
        </header>

        <section className="mt-10">
          <Gallery
            images={images}
            intelligenceAsset={{
              category,
              listingId: item.id,
            }}
            title={item.title}
          />
        </section>

        <section className="mt-16 grid gap-12 lg:grid-cols-[1fr_1fr]">

          <div>
            <p className="text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
              Overview
            </p>

            <h2 className="mt-4 text-3xl font-light md:text-4xl">
              {config.overview}
            </h2>

            {item.description && (
              <p className="mt-6 whitespace-pre-line text-sm leading-8 text-white/70 md:text-base">
                {item.description}
              </p>
            )}
          </div>

          {specs.length > 0 && (
            <div className="rounded-[30px] border border-white/10 bg-white/[0.03] p-7 md:p-9">
              <p className="text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
                Technical Specifications
              </p>

              <h2 className="mt-4 text-2xl font-light md:text-3xl">
                Especificaciones técnicas
              </h2>

              <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6">
                {specs.map((field) => (
                  <div
                    key={field.key}
                    className="border-b border-white/10 pb-4"
                  >
                    <dt className="text-xs text-white/45">
                      {field.label}
                    </dt>

                    <dd className="mt-2 break-words text-base text-white/90">
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>

        {scenes.length > 0 && (
          <section className="mt-20 border-t border-white/10 pt-12">
            <p className="text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
              Immersive Experience
            </p>

            <h2 className="mt-4 text-3xl font-light md:text-4xl">
              Recorrido virtual 360°
            </h2>

            <div className="mt-8 overflow-hidden rounded-[30px] border border-white/10">
              <Viewer360Stage
                intelligenceAsset={{ category, listingId: item.id }}
                scenes={scenes}
                className="h-[420px] w-full md:h-[650px]"
              />
            </div>
          </section>
        )}

        <section className="mt-20 border-t border-white/10 pt-12">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">

            <div>
              <p className="text-[10px] uppercase tracking-[0.35em] text-[#d6c3a1]">
                Private Advisory
              </p>

              <h2
                className="mt-4 text-3xl font-light md:text-5xl"
                style={{
                  fontFamily: "CormorantPEM, Georgia, serif",
                }}
              >
                Atención personalizada
              </h2>

              <p className="mt-6 max-w-xl text-sm leading-8 text-white/65 md:text-base">
                {config.advisory}
              </p>
            </div>

            <div className="rounded-[30px] border border-white/10 bg-white/[0.03] p-7 md:p-9">
              <PublicConciergeInquiry
                asset={{
                  category,
                  listingId: item.id,
                }}
                assetTitle={item.title}
              />

              <ContactCTA
                category={category}
                title={item.title}
                location={item.location || ""}
                price={
                  item.price
                    ? `${item.currency} ${item.price}`
                    : "Bajo consulta"
                }
                propertyUrl={`https://privateestatesmexico.com${basePath}/${encodeURIComponent(item.id)}`}
              />
            </div>

          </div>
        </section>

        <footer className="mt-20 flex flex-wrap items-center justify-between gap-5 border-t border-white/10 py-10">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/40">
            Private Estates México · {categoryLabel}
          </p>

          <Link
            href={basePath}
            className="border border-[#d6c3a1]/40 px-5 py-3 text-xs uppercase tracking-[0.2em] text-[#d6c3a1] transition hover:bg-white/5"
          >
            Ver colección completa
          </Link>
        </footer>

      </div>
    </main>
  );
}
