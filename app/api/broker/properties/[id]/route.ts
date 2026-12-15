import { syncPublicCollections } from "@/lib/sync-public-collections";
import { parseGeographicUpdate } from "@/lib/geographic";
import { ModuleAccessError } from "@/lib/modules/access";
import { requireRealEstateActor } from "@/lib/modules/real-estate-access";

export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getBrokerProperty,
  updateBrokerProperty,
  deleteBrokerProperty,
} from "@/lib/services/properties";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_: Request, context: RouteContext) {
  let actor: Awaited<ReturnType<typeof requireRealEstateActor>>;

  try {
    actor = await requireRealEstateActor();
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return Response.json(
        {
          ok: false,
          message: "Acceso inmobiliario no autorizado.",
        },
        {
          status: error.status,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    throw error;
  }


  const { id } = await context.params;
  const item = await getBrokerProperty(actor.id, id);

  if (!item) {
    return NextResponse.json({ ok: false, message: "Propiedad no encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, item });
}

export async function PATCH(req: Request, context: RouteContext) {
  let actor: Awaited<ReturnType<typeof requireRealEstateActor>>;

  try {
    actor = await requireRealEstateActor();
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return Response.json(
        {
          ok: false,
          message: "Acceso inmobiliario no autorizado.",
        },
        {
          status: error.status,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    throw error;
  }


  const { id } = await context.params;
  const body = await req.json();

    try {
      parseGeographicUpdate(body);
    } catch (error) {
      return Response.json(
        {
          ok: false,
          message: error instanceof Error
            ? error.message
            : "Ubicación inválida."
        },
        { status: 400 }
      );
    }


  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    (
      body.published !== undefined &&
      typeof body.published !== "boolean"
    )
  ) {
    return NextResponse.json(
      { ok: false, message: "Datos de publicacion invalidos." },
      { status: 400 }
    );
  }

  console.log("========== PATCH ==========");
  console.log("id:", id);
  console.log("pdfGallery:", body.pdfGallery);
  console.log("pdfAssignments:", JSON.stringify(body.pdfAssignments, null, 2));
  console.log("===========================");

  try {
    console.log("A: antes de updateBrokerProperty");
    const item = await updateBrokerProperty(actor.id, id, body, actor.role);
    console.log("B: updateBrokerProperty terminó");
    console.log("UPDATE RETURNED:", item?.id);

    console.log("UPDATE RETURNED:", item ? item.id : null);
    console.log("UPDATE PDF ASSIGNMENTS:", JSON.stringify((item as any)?.pdfAssignments, null, 2));

    if (!item) {
      return NextResponse.json({ ok: false, message: "Propiedad no encontrada." }, { status: 404 });
    }

    console.log("C: antes de hydrated");
    const hydrated = await prisma.brokerProperty.findFirst({
      where: {
        id,
      },
      include: {
        sceneItems: {
          include: {
            hotspots: {
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    console.log("D: hydrated =", !!hydrated);
    if (!hydrated) {
      return NextResponse.json({ ok: false, message: "Propiedad no encontrada tras guardar." }, { status: 404 });
    }

    const normalized = {
      id: hydrated.id,
      title: hydrated.title,
      slug: hydrated.slug,
      status: hydrated.status === "published" ? "published" : hydrated.status === "archived" ? "archived" : "draft",
      propertyType: hydrated.propertyType || "villa",
      location: hydrated.location || "",
      latitude: hydrated.latitude == null ? null : Number(hydrated.latitude),
      longitude: hydrated.longitude == null ? null : Number(hydrated.longitude),
      zoneSlug: hydrated.zoneSlug || "",
      zoneLabel: hydrated.zoneLabel || "",
      price: hydrated.price || "",
      currency: hydrated.currency || "MXN",
      bedrooms: hydrated.bedrooms ?? 0,
      bathrooms: hydrated.bathrooms ?? 0,
      halfBathrooms: hydrated.halfBathrooms ?? 0,
      areaInterior: hydrated.areaInterior != null ? String(hydrated.areaInterior) : "",
      areaTotal: hydrated.areaTotal != null ? String(hydrated.areaTotal) : "",
      areaBuilt: hydrated.areaBuilt != null ? String(hydrated.areaBuilt) : "",
      areaLand: hydrated.areaLand != null ? String(hydrated.areaLand) : "",
      areaCovered: hydrated.areaCovered != null ? String(hydrated.areaCovered) : "",
      tagline: hydrated.tagline || "",
      coverImage: hydrated.coverImage || "",
      gallery: Array.isArray(hydrated.gallery) ? hydrated.gallery : [],
      pdfGallery: Array.isArray((hydrated as any).pdfGallery) ? (hydrated as any).pdfGallery : [],
      pdfAssignments:
        (hydrated as any).pdfAssignments &&
        typeof (hydrated as any).pdfAssignments === "object" &&
        !Array.isArray((hydrated as any).pdfAssignments)
          ? (hydrated as any).pdfAssignments
          : {},
      videoUrl: hydrated.videoUrl || "",
      videoPoster: hydrated.videoPoster || "",
      videoType: hydrated.videoType || "upload",
      scenes360: hydrated.sceneItems.map((scene: any) => ({
        id: scene.id,
        title: scene.title,
        image: scene.image,
        thumbnail: scene.thumbnail || scene.image,
        initialYaw: scene.initialYaw ?? 0,
        initialPitch: scene.initialPitch ?? 0,
        hotspots: scene.hotspots.map((h: any) => ({
          id: h.id,
          pitch: h.pitch,
          yaw: h.yaw,
          label: h.label || "",
          targetSceneId: h.targetSceneId || "",
          type: h.type || "nav",
        })),
      })),
      source: hydrated.sourceProvider
        ? {
            provider:
              hydrated.sourceProvider === "TOKKO"
                ? "tokko"
                : hydrated.sourceProvider === "CSV"
                  ? "csv"
                  : hydrated.sourceProvider === "XML"
                    ? "xml"
                    : "manual",
            externalId: hydrated.sourceExternalId || undefined,
          }
        : { provider: "manual" },
      featured: hydrated.featured,
      published: hydrated.published,
      luxuryScore: hydrated.luxuryScore ?? 85,
      pemFactors: hydrated.pemFactors || {},
      description: hydrated.description || "",
      createdAt: hydrated.createdAt.toISOString(),
      updatedAt: hydrated.updatedAt.toISOString(),
    };

    if (hydrated.published) {
      await syncPublicCollections(false).catch(error => {
        console.error("PEM_COLLECTION_SYNC_ERROR", error);
      });
    }

    return NextResponse.json({ ok: true, item: normalized });
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        {
          status: error.status,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    const message = error instanceof Error ? error.message : "PATCH_FAILED";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}

export async function DELETE(_: Request, context: RouteContext) {
  let actor: Awaited<ReturnType<typeof requireRealEstateActor>>;

  try {
    actor = await requireRealEstateActor();
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return Response.json(
        {
          ok: false,
          message: "Acceso inmobiliario no autorizado.",
        },
        {
          status: error.status,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    throw error;
  }


  const { id } = await context.params;
  const deletedId = await deleteBrokerProperty(actor.id, id);

  if (!deletedId) {
    return NextResponse.json({ ok: false, message: "Propiedad no encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, deletedId });
}
