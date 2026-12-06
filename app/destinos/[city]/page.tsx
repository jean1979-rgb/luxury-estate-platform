import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPublicCollectionGroups } from "@/lib/public-collections";
import { geographicKey } from "@/lib/destination-geography";

export const dynamic = "force-dynamic";

export default async function CityPage({
  params,
  searchParams
}: {
  params: Promise<{ city: string }>;
  searchParams: Promise<{ zone?: string }>;
}) {
  const { city } = await params;
  const { zone } = await searchParams;
  const groups = await getPublicCollectionGroups();
  const group = groups.find(
    item => item.key === geographicKey(city)
  );

  if (!group) notFound();

  const collection = zone
    ? group.zones.find(item => item.key === zone)
    : undefined;

  if (zone && !collection) notFound();

  const properties = await prisma.brokerProperty.findMany({
    where: {
      published: true,
      id: {
        in: collection
          ? collection.propertyIds
          : group.propertyIds
      }
    },
    select: {
      id: true,
      title: true,
      coverImage: true,
      location: true
    }
  });

  return (
    <main className="min-h-screen bg-black text-white">
      <section className="mx-auto max-w-7xl px-6 py-16">
        <Link
          href={collection
            ? `/destinos/${group.key}`
            : "/real-estate"}
          className="text-sm text-[#d6c3a1]"
        >
          ← {collection ? group.name : "Destinos"}
        </Link>

        <h1 className="my-10 font-serif text-5xl">
          {collection?.name || group.name}
        </h1>

        {!collection && group.zones.length > 0 && (
          <div className="mb-16 grid gap-6 md:grid-cols-3">
            {group.zones.map(item => (
              <Link
                key={item.key}
                href={`/destinos/${group.key}?zone=${encodeURIComponent(item.key)}`}
                className="overflow-hidden border border-white/15"
              >
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="aspect-[4/3] w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="p-6">
                  <h2 className="font-serif text-3xl">
                    {item.name}
                  </h2>
                  <p className="mt-2 text-sm text-white/60">
                    {item.propertyIds.length} propiedades y desarrollos
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-3">
          {properties.map(property => (
            <Link
              key={property.id}
              href={`/properties/${property.id}`}
              className="overflow-hidden border border-white/15"
            >
              {property.coverImage && (
                <img
                  src={property.coverImage}
                  alt={property.title}
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              )}
              <div className="p-6">
                <h3 className="font-serif text-2xl">
                  {property.title}
                </h3>
                <p className="mt-2 text-sm text-white/60">
                  {property.location}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
