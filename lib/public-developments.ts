import { developmentReferencePrice } from "@/lib/development-reference";
import { prisma } from "@/lib/prisma";
import { geographicKeys, matchesDestination } from "@/lib/destination-geography";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function normalize(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function getPublicDevelopments(destination?: string) {
  const rows = await prisma.brokerProperty.findMany({
    where: { published: true },
    select: {
      id: true,
      slug: true,
      title: true,
      city: true,
      location: true,
      zoneSlug: true,
      zoneLabel: true,
      coverImage: true,
      gallery: true,
      developmentDetails: true
    },
    orderBy: { updatedAt: "desc" }
  });

  const developments = rows.flatMap(row => {
    const details = object(row.developmentDetails);

    if (
      !details.name &&
      !details.projectedUnits &&
      !Array.isArray(details.inventory)
    ) return [];

    const commercial = object(details.commercialReference);
    const location = object(details.location);
    const commercialPrice = Number(commercial.priceFrom);
    const price = Number.isFinite(commercialPrice) && commercialPrice > 0
      ? commercialPrice
      : developmentReferencePrice(details) ?? 0;
    const gallery = Array.isArray(row.gallery) ? row.gallery : [];
    const fallback = gallery.find(item => typeof item === "string");

    const image = row.coverImage ||
      (typeof fallback === "string" ? fallback : null);

    return [{
      id: row.id,
      slug: row.slug,
      title: row.title,
      image,
      location: row.location || row.zoneLabel || row.city,
      city: row.city,
      priceFrom: Number.isFinite(price) && price > 0 ? price : null,
      destinationKeys: geographicKeys(
        row.city,
        row.location,
        row.zoneSlug,
        row.zoneLabel,
        location.city,
        location.zone
      )
    }];
  });

  if (!destination) return developments;

  const key = normalize(destination);

  const linkedDestination = await prisma.publicDestination.findUnique({
    where: { slug: destination },
    include: {
      featuredProperties: {
        where: { isVisible: true }
      }
    }
  });

  const linkedIds = new Set(
    linkedDestination?.featuredProperties.map(item => item.propertyId) || []
  );

  return developments.filter(item =>
    linkedIds.has(item.id) ||
    matchesDestination(key, ...item.destinationKeys)
  );
}
