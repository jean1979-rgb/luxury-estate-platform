import "server-only";
import { prisma } from "@/lib/prisma";
import type { ListingCategory } from "@/lib/listings/categories";

const publicListingSelect = {
  id: true,
  title: true,
  slug: true,
  description: true,
  price: true,
  currency: true,
  location: true,
  coverImage: true,
  gallery: true,
  specifications: true,
} as const;

export async function getPublishedListings(category: ListingCategory) {
  return prisma.listing.findMany({
    where: {
      category,
      status: "PUBLISHED",
    },
    select: publicListingSelect,
    orderBy: { updatedAt: "desc" },
  });
}

export async function getPublishedListing(category: ListingCategory, id: string) {
  return prisma.listing.findFirst({
    where: {
      id,
      category,
      status: "PUBLISHED",
    },
    select: publicListingSelect,
  });
}
