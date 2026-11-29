import "server-only";

import type { Prisma } from "@prisma/client";
import type { IntelligenceEventInput } from "./events";

export class IntelligenceAssetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IntelligenceAssetError";
  }
}

export async function validateIntelligenceAsset(
  tx: Prisma.TransactionClient,
  event: IntelligenceEventInput
): Promise<void> {
  const {
    category,
    propertyId,
    listingId,
  } = event;

  if (propertyId && listingId) {
    throw new IntelligenceAssetError(
      "MULTIPLE_ASSETS"
    );
  }

  if (propertyId) {
    if (category !== "REAL_ESTATE") {
      throw new IntelligenceAssetError(
        "INVALID_PROPERTY_CATEGORY"
      );
    }

    const property = await tx.brokerProperty.findFirst({
      where: {
        id: propertyId,
        published: true,
      },
      select: {
        id: true,
      },
    });

    if (!property) {
      throw new IntelligenceAssetError(
        "ASSET_NOT_AVAILABLE"
      );
    }

    return;
  }

  if (listingId) {
    if (!category || category === "REAL_ESTATE") {
      throw new IntelligenceAssetError(
        "INVALID_LISTING_CATEGORY"
      );
    }

    const listing = await tx.listing.findFirst({
      where: {
        id: listingId,
        category,
        status: "PUBLISHED",
      },
      select: {
        id: true,
      },
    });

    if (!listing) {
      throw new IntelligenceAssetError(
        "ASSET_NOT_AVAILABLE"
      );
    }
  }
}
