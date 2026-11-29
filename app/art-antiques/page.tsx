import type { Metadata } from "next";
import ListingCatalog from "@/components/listings/ListingCatalog";
import {
  PUBLIC_CATEGORY_CONFIG,
  publicCategoryLabel,
} from "@/lib/listings/public-category-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${publicCategoryLabel("ART_ANTIQUES")} | Private Estates México`,
  description: PUBLIC_CATEGORY_CONFIG["ART_ANTIQUES"].description,
  alternates: {
    canonical: "https://privateestatesmexico.com/art-antiques",
  },
};

export default function CatalogPage() {
  return <ListingCatalog category="ART_ANTIQUES" />;
}
