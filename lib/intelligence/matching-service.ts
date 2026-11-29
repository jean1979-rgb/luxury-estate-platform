import "server-only";

import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  getModulePermissions,
} from "@/lib/modules/access";
import { isModuleCategory } from "@/lib/modules/config";
import {
  rankMatchingAssets,
  type MatchingPreferences,
  type MatchingAsset,
} from "./matching-engine";

export function parseInventoryPrice(value: string | null) {
  if (!value) return null;

  const text = value.trim();

  if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:[.][0-9]{1,2})?$/.test(text)) {
    return null;
  }

  const price = Number(text.replace(/,/g, ""));

  return Number.isFinite(price) && price > 0
    ? price
    : null;
}

export async function getInventoryMatches(
  preferences: MatchingPreferences,
  excludeAssetId?: string
) {
  if (!isModuleCategory(preferences.category)) return [];

  return prisma.$transaction(async tx => {
    const actor = await requireModuleActor(tx);
    const permissions = await getModulePermissions(actor, tx);

    if (!permissions.some(
      item => item.category === preferences.category
    )) return [];

    const candidates: MatchingAsset[] = [];
    const titles = new Map<string, string>();

    if (preferences.category === "REAL_ESTATE") {
      const properties = await tx.brokerProperty.findMany({
        where: {
          published: true,
          ...(excludeAssetId ? {
            id: { not: excludeAssetId },
          } : {}),
          ...(actor.role === "BROKER" ? {
            ownerBrokerId: actor.id,
          } : {}),
        },
        select: {
          id: true,
          title: true,
          price: true,
          currency: true,
          city: true,
          location: true,
          propertyType: true,
          bedrooms: true,
          bathrooms: true,
        },
      });

      for (const property of properties) {
        titles.set(property.id, property.title);

        const features = [
          property.propertyType,
          property.bedrooms !== null
            ? property.bedrooms + " recámaras" : null,
          property.bathrooms !== null
            ? property.bathrooms + " baños" : null,
        ].filter((value): value is string => Boolean(value));

        candidates.push({
          id: property.id,
          category: "REAL_ESTATE",
          published: true,
          price: parseInventoryPrice(property.price),
          currency: property.currency,
          location: property.location || property.city,
          features,
        });
      }
    } else {
      const listings = await tx.listing.findMany({
        where: {
          category: preferences.category,
          status: "PUBLISHED",
          ...(excludeAssetId ? {
            id: { not: excludeAssetId },
          } : {}),
          ...(actor.role === "BROKER" ? {
            ownerId: actor.id,
          } : {}),
        },
        select: {
          id: true,
          title: true,
          category: true,
          price: true,
          currency: true,
          location: true,
        },
      });

      for (const listing of listings) {
        titles.set(listing.id, listing.title);

        candidates.push({
          id: listing.id,
          category: listing.category,
          published: true,
          price: parseInventoryPrice(listing.price),
          currency: listing.currency,
          location: listing.location,
          features: [],
        });
      }
    }

    return rankMatchingAssets(preferences, candidates, 20)
      .map(result => ({
        ...result,
        title: titles.get(result.assetId) ?? "",
      }));

  }, {
    isolationLevel: "RepeatableRead",
    maxWait: 5000,
    timeout: 15000,
  });
}
