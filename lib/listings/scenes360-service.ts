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
import {
  readYachtScenes360,
  validateYachtScenes360,
} from "@/lib/listings/yacht-scenes360";
import type { ListingCategory } from "@/lib/listings/categories";
import { LISTING_CATEGORY_ROUTES, supportsListingScenes360 } from "@/lib/listings/category-routes";

export function createScenes360Handlers(
  category: ListingCategory
) {
  const categorySlug = LISTING_CATEGORY_ROUTES[category];

  type Context = {
    params: Promise<{ id: string }>;
  };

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
        specifications: true,
        updatedAt: true,
      },
    });

    if (!yacht) return null;

    return { user, yacht };
  }

  async function GET(
    _request: Request,
    context: Context
  ) {

    if (!supportsListingScenes360(category)) {
      return NextResponse.json(
        { ok: false, message: "Recorridos 360 no disponibles para esta categoria." },
        { status: 404 }
      );
    }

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
      scenes: readYachtScenes360(
        access.yacht.specifications
      ),
    });
  }

  async function PUT(
    request: Request,
    context: Context
  ) {

    if (!supportsListingScenes360(category)) {
      return NextResponse.json(
        { ok: false, message: "Recorridos 360 no disponibles para esta categoria." },
        { status: 404 }
      );
    }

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

      let scenes;

      try {
        scenes = validateYachtScenes360(input.scenes);
      } catch (error) {
        return NextResponse.json(
          {
            ok: false,
            message:
              error instanceof Error
                ? error.message
                : "Escenas inválidas.",
          },
          { status: 400 }
        );
      }

      if (scenes.length > 0) {
        const accountId = readR2Variable("R2_ACCOUNT_ID");
        const accessKeyId = readR2Variable("R2_ACCESS_KEY_ID");
        const secretAccessKey = readR2Variable("R2_SECRET_ACCESS_KEY");
        const bucket = readR2Variable("R2_BUCKET");
        const publicUrl = readR2Variable("R2_PUBLIC_URL");

        if (
          !accountId ||
          !accessKeyId ||
          !secretAccessKey ||
          !bucket ||
          !publicUrl
        ) {
          return NextResponse.json(
            { ok: false, message: "R2 no configurado." },
            { status: 503 }
          );
        }

        const base = publicUrl.replace(/\/+$/, "");
        const prefix = `listings/${categorySlug}/${id}/scenes360/`;

        const s3 = new S3Client({
          region: "auto",
          endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
          credentials: {
            accessKeyId,
            secretAccessKey,
          },
        });

        for (const scene of scenes) {
          if (!scene.image.startsWith(`${base}/${prefix}`)) {
            return NextResponse.json(
              {
                ok: false,
                message:
                  "La panorámica no pertenece a este activo.",
              },
              { status: 400 }
            );
          }

          const key = scene.image.slice(base.length + 1);

          if (
            !/^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/.test(key.slice(prefix.length))
          ) {
            return NextResponse.json(
              {
                ok: false,
                message: "Ruta de panorámica inválida.",
              },
              { status: 400 }
            );
          }

          try {
            const metadata = await s3.send(
              new HeadObjectCommand({
                Bucket: bucket,
                Key: key,
              })
            );

            const size = metadata.ContentLength ?? 0;
            const type = metadata.ContentType ?? "";

            if (
              size <= 0 ||
              size > 30 * 1024 * 1024 ||
              !["image/jpeg", "image/png", "image/webp"].includes(type)
            ) {
              return NextResponse.json(
                {
                  ok: false,
                  message:
                    "Panorámica inválida o mayor de 30 MB.",
                },
                { status: 400 }
              );
            }
          } catch {
            return NextResponse.json(
              {
                ok: false,
                message:
                  "Una panorámica no existe en R2.",
              },
              { status: 400 }
            );
          }
        }
      }

      const current = access.yacht.specifications;

      const specifications =
        current &&
        typeof current === "object" &&
        !Array.isArray(current)
          ? { ...current, scenes360: scenes }
          : { scenes360: scenes };

      const result = await prisma.listing.updateMany({
        where: {
          id,
          category,
          updatedAt: access.yacht.updatedAt,
          ...(access.user.role === "ADMIN"
            ? {}
            : { ownerId: access.user.id }),
        },
        data: {
          specifications,
        },
      });

      if (result.count !== 1) {
        return NextResponse.json(
          { ok: false, message: "Activo no encontrado." },
          { status: 404 }
        );
      }

      return NextResponse.json({
        ok: true,
        scenes,
      });
    } catch (error) {
      console.error("Yacht scenes360 PUT:", error);

      return NextResponse.json(
        {
          ok: false,
          message: "No se pudieron guardar las escenas.",
        },
        { status: 500 }
      );
    }
  }

  return { GET, PUT };
}
