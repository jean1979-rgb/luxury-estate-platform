import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import PremiumPropertyMap from "@/components/maps/PremiumPropertyMap";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mapa de propiedades | Private Estates México",
  description: "Explora nuestra colección inmobiliaria por ubicación."
};

export default async function MapPage({
  searchParams
}: {
  searchParams: Promise<{ ciudad?: string }>
}) {

  const params = await searchParams;
  const initialCity = params.ciudad || "";

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!
  });

  const prisma = new PrismaClient({ adapter });

  try {

    const rows = await prisma.brokerProperty.findMany({
      where: {
        published: true,
        latitude: { not: null },
        longitude: { not: null }
      },
      select: {
        id: true,
        title: true,
        slug: true,
        latitude: true,
        longitude: true,
        city: true,
        location: true,
        coverImage: true
      }
    });

    const properties = rows.map(p => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      latitude: Number(p.latitude),
      longitude: Number(p.longitude),
      city: p.city,
      location: p.location || p.city,
      coverImage: p.coverImage
    })).filter(p =>
      Number.isFinite(p.latitude) &&
      Number.isFinite(p.longitude) &&
      Math.abs(p.latitude) <= 90 &&
      Math.abs(p.longitude) <= 180 &&
      !(p.latitude === 0 && p.longitude === 0)
    );

    return (
      <main className="min-h-screen bg-[#0b0b0b] px-4 py-10 text-white md:px-10">

        <div className="mx-auto max-w-[1600px]">

          <a
            href="/"
            className="mb-8 inline-block text-xs uppercase tracking-widest text-[#c5aa78]"
          >
            ← Private Estates México
          </a>

          <PremiumPropertyMap
            properties={properties}
            heading={initialCity || "Explora México"}
            initialCity={initialCity}
          />

        </div>

      </main>
    );

  } finally {
    await prisma.$disconnect();
  }
}
