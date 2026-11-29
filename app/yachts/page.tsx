import type { Metadata } from "next";
import ListingCatalog from "@/components/listings/ListingCatalog";
import {
  PUBLIC_CATEGORY_CONFIG,
  publicCategoryLabel,
} from "@/lib/listings/public-category-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${publicCategoryLabel("YACHTS")} | Private Estates México`,
  description: PUBLIC_CATEGORY_CONFIG["YACHTS"].description,
  alternates: {
    canonical: "https://privateestatesmexico.com/yachts",
  },
};

export default function CatalogPage() {
  return <ListingCatalog category="YACHTS" />;
}
