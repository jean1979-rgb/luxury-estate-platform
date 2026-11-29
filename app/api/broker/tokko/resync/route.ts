import { NextResponse } from "next/server";
import { ModuleAccessError } from "@/lib/modules/access";
import {
  requireRealEstateActor,
  requireRealEstatePublishAccess,
} from "@/lib/modules/real-estate-access";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type TokkoPhoto = {
  image?: string;
  url?: string;
};

type TokkoProperty = {
  id?: number | string;
  publication_title?: string;
  title?: string;
  description?: string;
  location?: {
    full_location?: string;
  };
  type?: {
    name?: string;
  };
  operations?: {
    prices?: {
      price?: string | number;
    }[];
  }[];
  photos?: TokkoPhoto[];
};

type TokkoResponse = {
  objects?: TokkoProperty[];
};

function isTokkoResponse(value: unknown): value is TokkoResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { objects?: unknown };
  return candidate.objects === undefined || Array.isArray(candidate.objects);
}

function safeJsonArray<T>(input: unknown): T[] {
  try {
    return JSON.parse(JSON.stringify(Array.isArray(input) ? input : []));
  } catch {
    return [];
  }
}

function asOptionalString(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

export async function POST() {
  try {
    const actor = await requireRealEstateActor();

    const broker = await prisma.brokerProfile.findUnique({
      where: { userId: actor.id },
    });

    if (!broker?.tokkoApiKey || !broker.tokkoEnabled) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const res = await fetch(
      `https://www.tokkobroker.com/api/v1/property/?lang=es_ar&format=json&limit=200&key=${broker.tokkoApiKey}`,
      { cache: "no-store" }
    );

    const json: unknown = await res.json();
    const items: TokkoProperty[] = isTokkoResponse(json) ? json.objects ?? [] : [];

    let updated = 0;
    let skipped = 0;
    let skippedPublication = 0;

    for (const raw of items) {
      const extId = raw.id != null ? String(raw.id) : "";

      if (!extId) {
        skipped++;
        continue;
      }

      const existing = await prisma.brokerProperty.findFirst({
        where: {
          ownerBrokerId: actor.id,
          sourceExternalId: extId,
        },
      });

      if (!existing) {
        skipped++;
        continue;
      }

      if (existing.published) {
        try {
          await requireRealEstatePublishAccess(actor.id);
        } catch (error) {
          if (
            error instanceof ModuleAccessError &&
            error.status === 403
          ) {
            skipped++;
            skippedPublication++;
            continue;
          }

          throw error;
        }
      }

      const gallery =
        raw.photos?.map((p) => p.image || p.url).filter((value): value is string => Boolean(value)) ?? [];

      const result = await prisma.brokerProperty.updateMany({
        where: {
          id: existing.id,
          ownerBrokerId: actor.id,
          published: existing.published,
          updatedAt: existing.updatedAt,
        },
        data: {
          title: raw.publication_title || raw.title || existing.title,
          description: raw.description || existing.description,
          location: raw.location?.full_location || existing.location,
          propertyType: raw.type?.name || existing.propertyType,
          price: asOptionalString(raw.operations?.[0]?.prices?.[0]?.price) ?? existing.price,
          gallery: safeJsonArray<string>(gallery),
          coverImage: gallery[0] || existing.coverImage,
        },
      });

      if (result.count !== 1) {
        skipped++;
        continue;
      }

      updated++;
    }

    await prisma.brokerProfile.update({
      where: { id: broker.id },
      data: { tokkoLastSyncAt: new Date() },
    });

    return NextResponse.json({
      ok: true,
      updated,
      skipped,
      skippedPublication,
    });
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return NextResponse.json(
        { ok: false, message: "Acceso inmobiliario no autorizado." },
        {
          status: error.status,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
