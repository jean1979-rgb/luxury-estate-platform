import { prisma } from "@/lib/prisma";
import {
  normalizeCollectionCity,
  collectionIdentity
} from "@/lib/destination-geography";

export async function syncPublicCollections(
  dryRun = true
) {
  const properties = await prisma.brokerProperty.findMany({
    where: { published: true },
    select: {
      city: true,
      zoneSlug: true,
      zoneLabel: true,
      coverImage: true
    }
  });

  const candidates = new Map<string, {
    slug: string;
    name: string;
    heroImage: string | null;
  }>();

  for (const property of properties) {
    const city = normalizeCollectionCity(property.city);
    if (!city) continue;

    const identity = collectionIdentity(
      city.name,
      property.zoneSlug || property.zoneLabel
    );

    if (!identity) continue;

    if (!candidates.has(identity.slug)) {
      candidates.set(identity.slug, {
        slug: identity.slug,
        name: property.zoneLabel || identity.zoneLabel,
        heroImage: property.coverImage
      });
    }
  }

  const existing = await prisma.publicDestination.findMany({
    where: {
      slug: {
        in: [...Array.from(candidates.keys()), "bosque-real"]
      }
    },
    select: {
      slug: true,
      name: true
    }
  });

  const registered = new Map(
    existing.map(item => [item.slug, item.name])
  );

  // Preserve existing collections managed by legacy pages.
  const legacyCollections = new Set([
    "acapulco--real-diamante",
    "acapulco--las-brisas-hillside-estates",
    "acapulco--beachfront-residences",
    "huixquilucan--bosque-real"
  ]);

  const pending = Array.from(candidates.values())
    .filter(item => !legacyCollections.has(item.slug))
    .filter(item =>
      !registered.has(item.slug) &&
      !(item.slug === "huixquilucan--bosque-real" &&
        registered.has("bosque-real"))
    );

  if (!dryRun && pending.length) {
    await prisma.publicDestination.createMany({
      data: pending.map(item => ({
        ...item,
        status: "published"
      })),
      skipDuplicates: true
    });
  }

  return {
    dryRun,
    detected: candidates.size,
    existing: existing.length,
    pending,
    preserved: existing
  };
}
