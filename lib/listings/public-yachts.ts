import "server-only";

import {
  getPublishedListings,
  getPublishedListing,
} from "@/lib/listings/public-listings";

export function getPublishedYachts() {
  return getPublishedListings("YACHTS");
}

export function getPublishedYacht(id: string) {
  return getPublishedListing("YACHTS", id);
}
