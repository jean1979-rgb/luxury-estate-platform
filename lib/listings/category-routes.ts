import type { ListingCategory } from "@/lib/listings/categories";

export const LISTING_CATEGORY_ROUTES: Record<ListingCategory, string> = {
  YACHTS: "yachts",
  AVIATION: "aviation",
  AUTOMOBILES: "automobiles",
  MOTORCYCLES: "motorcycles",
  WATCHES: "watches",
  ART_ANTIQUES: "art-antiques",
};

export function listingCategoryPath(
  category: ListingCategory,
  role?: "admin" | "broker"
): string {
  const slug = LISTING_CATEGORY_ROUTES[category];

  return role ? `/${role}/${slug}` : `/${slug}`;
}


export function supportsListingScenes360(
  category: ListingCategory
): boolean {
  return (
    category === "YACHTS" ||
    category === "AVIATION" ||
    category === "AUTOMOBILES"
  );
}
