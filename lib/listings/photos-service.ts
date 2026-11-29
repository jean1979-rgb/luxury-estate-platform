import { readR2Variable } from "@/lib/storage/r2-config";
import {
  hasModuleAccess,
  isModuleEnforcementEnabled,
  ModuleAccessError,
} from "@/lib/modules/access";

import "server-only";
import { NextResponse } from "next/server";
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ListingCategory } from "@/lib/listings/categories";
import { LISTING_CATEGORY_ROUTES } from "@/lib/listings/category-routes";

export function createPhotosHandlers(
  category: ListingCategory
) {
  const categorySlug = LISTING_CATEGORY_ROUTES[category];

  type Context = {
    params: Promise<{ id: string }>;
  };

  type Photo = {
    key: string;
    url: string;
  };

  const MAX_PHOTOS = 60;

  async function authorize(id: string) {
    const session = await auth();

    if (!session?.user?.id) return null;

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, status: true },
    });

    if (
      !user ||
      user.status !== "ACTIVE" ||
      (user.role !== "ADMIN" && user.role !== "BROKER")
    ) {
      return null;
    }

    if (
      user.role === "BROKER" &&
      isModuleEnforcementEnabled()
    ) {
      let allowed = false;

      try {
        allowed = await hasModuleAccess(
          {
            id: user.id,
            role: "BROKER",
            status: "ACTIVE",
          },
          category
        );
      } catch (error) {
        if (!(error instanceof ModuleAccessError)) {
          throw error;
        }
      }

      if (!allowed) {
        return null;
      }
    }

    const yacht = await prisma.listing.findFirst({
      where: {
        id,
        category,
        ...(user.role === "ADMIN"
          ? {}
          : { ownerId: user.id }),
      },
      select: {
        id: true,
        gallery: true,
        coverImage: true,
        updatedAt: true,
      },
    });

    if (!yacht) return null;

    return { user, yacht };
  }

  function existingPhotos(value: unknown): Photo[] {
    if (!Array.isArray(value)) return [];

    return value.filter(
      (photo): photo is Photo =>
        photo !== null &&
        typeof photo === "object" &&
        typeof photo.key === "string" &&
        typeof photo.url === "string"
    );
  }

  async function GET(
    _request: Request,
    context: Context
  ) {
    const { id } = await context.params;
    const access = await authorize(id);

    if (!access) {
      return NextResponse.json(
        { ok: false, message: "Activo no disponible." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      photos: existingPhotos(access.yacht.gallery),
      coverImage: access.yacht.coverImage,
    });
  }

  async function PUT(
    request: Request,
    context: Context
  ) {
    try {
      const { id } = await context.params;
      const access = await authorize(id);

      if (!access) {
        return NextResponse.json(
          { ok: false, message: "Activo no disponible." },
          { status: 404 }
        );
      }

      const body: unknown = await request.json();

      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
      ) {
        return NextResponse.json(
          { ok: false, message: "Datos inválidos." },
          { status: 400 }
        );
      }

      const input = body as Record<string, unknown>;
      const photos = input.photos;

      if (
        !Array.isArray(photos) ||
        photos.length > MAX_PHOTOS
      ) {
        return NextResponse.json(
          { ok: false, message: "Galería inválida." },
          { status: 400 }
        );
      }

      const publicUrl = readR2Variable("R2_PUBLIC_URL");
      const accountId = readR2Variable("R2_ACCOUNT_ID");
      const accessKeyId = readR2Variable("R2_ACCESS_KEY_ID");
      const secretAccessKey = readR2Variable("R2_SECRET_ACCESS_KEY");
      const bucket = readR2Variable("R2_BUCKET");

      if (
        !publicUrl ||
        !accountId ||
        !accessKeyId ||
        !secretAccessKey ||
        !bucket
      ) {
        return NextResponse.json(
          { ok: false, message: "R2 no configurado." },
          { status: 503 }
        );
      }

      const base = publicUrl.replace(/\/+$/, "");
      const prefix = `listings/${categorySlug}/${id}/`;

      const normalized: Photo[] = [];
      const seen = new Set<string>();

      for (const photo of photos) {
        if (
          !photo ||
          typeof photo !== "object" ||
          Array.isArray(photo) ||
          typeof photo.key !== "string"
        ) {
          return NextResponse.json(
            { ok: false, message: "Fotografía inválida." },
            { status: 400 }
          );
        }

        const key = photo.key;

        if (
          !key.startsWith(prefix) ||
          !/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key.slice(prefix.length)) ||
          seen.has(key)
        ) {
          return NextResponse.json(
            { ok: false, message: "Archivo no permitido." },
            { status: 400 }
          );
        }

        seen.add(key);
        normalized.push({
          key,
          url: `${base}/${key}`,
        });
      }

      const s3 = new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
      });

      for (const photo of normalized) {
        try {
          const photoMetadata = await s3.send(
            new HeadObjectCommand({
              Bucket: bucket,
              Key: photo.key,
            })
          );

            const photoSize = photoMetadata.ContentLength ?? 0;
            const photoType = photoMetadata.ContentType ?? "";

            if (
              photoSize <= 0 ||
              photoSize > 15 * 1024 * 1024 ||
              !["image/jpeg", "image/png", "image/webp"].includes(photoType)
            ) {
              return NextResponse.json(
                {
                  ok: false,
                  message: "Imagen inválida o mayor de 15 MB.",
                },
                { status: 400 }
              );
            }

        } catch {
          return NextResponse.json(
            {
              ok: false,
              message: "Una fotografía no existe en R2.",
            },
            { status: 400 }
          );
        }
      }

      const requestedCover = input.coverKey;

      if (
        requestedCover !== null &&
        requestedCover !== undefined &&
        typeof requestedCover !== "string"
      ) {
        return NextResponse.json(
          { ok: false, message: "Portada inválida." },
          { status: 400 }
        );
      }

      if (
        requestedCover &&
        !normalized.some(photo => photo.key === requestedCover)
      ) {
        return NextResponse.json(
          { ok: false, message: "La portada no está en la galería." },
          { status: 400 }
        );
      }

      const cover =
        normalized.find(photo => photo.key === requestedCover) ??
        normalized[0];

      const result = await prisma.listing.updateMany({
        where: {
          id,
          updatedAt: access.yacht.updatedAt,
          category,
          ...(access.user.role === "ADMIN"
            ? {}
            : { ownerId: access.user.id }),
        },
        data: {
          gallery: normalized,
          coverImage: cover?.url ?? null,
        },
      });

      if (result.count !== 1) {
        return NextResponse.json(
          { ok: false, message: "El activo fue modificado. Recarga antes de guardar." },
          { status: 409 }
        );
      }

      return NextResponse.json({
        ok: true,
        photos: normalized,
        coverImage: cover?.url ?? null,
      });
    } catch (error) {
      console.error("Yacht gallery PUT:", error);

      return NextResponse.json(
        { ok: false, message: "No se pudo guardar la galería." },
        { status: 500 }
      );
    }
  }

  return { GET, PUT };
}
