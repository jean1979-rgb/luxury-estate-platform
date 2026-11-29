import type { Metadata } from "next";
import ListingCatalog from "@/components/listings/ListingCatalog";
import {
  PUBLIC_CATEGORY_CONFIG,
  publicCategoryLabel,
} from "@/lib/listings/public-category-config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${publicCategoryLabel("AUTOMOBILES")} | Private Estates México`,
  description: PUBLIC_CATEGORY_CONFIG["AUTOMOBILES"].description,
  alternates: {
    canonical: "https://privateestatesmexico.com/automobiles",
  },
};

export default function CatalogPage() {
  return <ListingCatalog category="AUTOMOBILES" />;
}
