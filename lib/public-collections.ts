import { prisma } from "@/lib/prisma";
import {
  normalizeCollectionCity,
  collectionIdentity
} from "@/lib/destination-geography";

export async function getPublicCollectionGroups() {

  const rows = await prisma.brokerProperty.findMany({
    where: { published: true },
    select: {
      id: true,
      city: true,
      zoneSlug: true,
      zoneLabel: true,
      coverImage: true
    }
  });

  const cities = new Map<string, {
    key: string;
    name: string;
    propertyIds: string[];
    image: string | null;
    zones: Map<string, {
      key: string;
      name: string;
      propertyIds: string[];
      image: string | null;
    }>;
  }>();

  for (const row of rows) {
    const normalized = normalizeCollectionCity(row.city);
    if (!normalized) continue;
    const key = normalized.key;

    if (!cities.has(key)) {
      cities.set(key, {
        key,
        name: normalized.name,
        propertyIds: [],
        image: row.coverImage,
        zones: new Map()
      });
    }

    const city = cities.get(key)!;
    city.propertyIds.push(row.id);
    city.image ||= row.coverImage;

    const identity = collectionIdentity(
      normalized.name,
      row.zoneSlug || row.zoneLabel
    );

    if (!identity) continue;

    if (!city.zones.has(identity.zoneKey)) {
      city.zones.set(identity.zoneKey, {
        key: identity.slug,
        name: row.zoneLabel || identity.zoneLabel,
        propertyIds: [],
        image: row.coverImage
      });
    }

    const zone = city.zones.get(identity.zoneKey)!;
    zone.propertyIds.push(row.id);
    zone.image ||= row.coverImage;
  }

  const editorialRecords = await prisma.publicDestination.findMany({
    select: {
      slug: true,
      name: true,
      heroImage: true,
      status: true,
      sortOrder: true
    }
  });

  const editorialBySlug = new Map(
    editorialRecords.map(record => [record.slug, record])
  );


  // PEM_MANUAL_COLLECTIONS_V1
  for (const record of editorialRecords) {
    if (record.status !== "published") continue;

    const parts = record.slug.split("--");
    if (parts.length !== 2) continue;

    const [cityKey, zoneKey] = parts;
    if (!cityKey || !zoneKey || cityKey === zoneKey) continue;

    if (!cities.has(cityKey)) {
      const cityEditorial = editorialBySlug.get(cityKey);
      const cityName = cityEditorial?.name ||
        cityKey.split("-").map(word =>
          word.charAt(0).toUpperCase() + word.slice(1)
        ).join(" ");

      cities.set(cityKey, {
        key: cityKey,
        name: cityName,
        propertyIds: [],
        image: record.heroImage,
        zones: new Map()
      });
    }

    const city = cities.get(cityKey)!;

    if (!city.zones.has(zoneKey)) {
      city.zones.set(zoneKey, {
        key: record.slug,
        name: record.name,
        propertyIds: [],
        image: record.heroImage
      });
    }
  }

  return Array.from(cities.values()).map(city => ({
    ...city,
    zones: Array.from(city.zones.values())
      .map(zone => {
        const editorial = editorialBySlug.get(zone.key) ||
          (zone.key === "huixquilucan--bosque-real"
            ? editorialBySlug.get("bosque-real")
            : undefined);

        return {
          ...zone,
          name: editorial?.name || zone.name,
          image: editorial?.heroImage || zone.image,
          visible: !editorial || editorial.status === "published",
          sortOrder: editorial?.sortOrder ?? 0
        };
      })
      .filter(zone => zone.visible)
      .sort((a, b) =>
        a.sortOrder - b.sortOrder ||
        a.name.localeCompare(b.name, "es")
      )
  }));
}
