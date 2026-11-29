import { readR2Variable } from "@/lib/storage/r2-config";
import {
  hasModuleAccess,
  isModuleEnforcementEnabled,
  ModuleAccessError,
} from "@/lib/modules/access";

import "server-only";
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ListingCategory } from "@/lib/listings/categories";
import { LISTING_CATEGORY_ROUTES, supportsListingScenes360 } from "@/lib/listings/category-routes";

export function createScenes360PresignHandlers(
  category: ListingCategory
) {
  const categorySlug = LISTING_CATEGORY_ROUTES[category];

  type Context = {
    params: Promise<{ id: string }>;
  };

  const MAX_BYTES = 30 * 1024 * 1024;

  const CONTENT_TYPES: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  async function POST(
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
      const session = await auth();

      if (!session?.user?.id) {
        return NextResponse.json(
          { ok: false, message: "No autorizado." },
          { status: 401 }
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          id: true,
          role: true,
          status: true,
        },
      });

      if (
        !user ||
        user.status !== "ACTIVE" ||
        !["ADMIN", "BROKER"].includes(user.role)
      ) {
        return NextResponse.json(
          { ok: false, message: "Acceso denegado." },
          { status: 403 }
        );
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
          return NextResponse.json(
            { ok: false, message: "Modulo no autorizado." },
            { status: 403 }
          );
        }
      }

      const { id } = await context.params;

      const yacht = await prisma.listing.findFirst({
        where: {
          id,
          category,
          ...(user.role === "ADMIN"
            ? {}
            : { ownerId: user.id }),
        },
        select: { id: true },
      });

      if (!yacht) {
        return NextResponse.json(
          { ok: false, message: "Activo no encontrado." },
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
      const contentType = input.contentType;
      const fileSize = input.fileSize;

      if (
        typeof contentType !== "string" ||
        !Object.prototype.hasOwnProperty.call(CONTENT_TYPES, contentType) ||
        typeof fileSize !== "number" ||
        !Number.isSafeInteger(fileSize) ||
        fileSize <= 0 ||
        fileSize > MAX_BYTES
      ) {
        return NextResponse.json(
          {
            ok: false,
            message:
              "Panorámica inválida. Máximo 30 MB.",
          },
          { status: 400 }
        );
      }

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

      const extension = CONTENT_TYPES[contentType];

      const key =
        `listings/${categorySlug}/${yacht.id}/scenes360/` +
        `${crypto.randomUUID()}.${extension}`;

      const s3 = new S3Client({
        region: "auto",
        endpoint:
          `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });

      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
      });

      const uploadUrl = await getSignedUrl(
        s3,
        command,
        { expiresIn: 300 }
      );

      return NextResponse.json({
        ok: true,
        uploadUrl,
        url: `${publicUrl.replace(/\/+$/, "")}/${key}`,
        key,
        maxBytes: MAX_BYTES,
        expiresIn: 300,
      });
    } catch (error) {
      console.error("Listing panorama presign:", error);

      return NextResponse.json(
        {
          ok: false,
          message:
            "No se pudo preparar la carga 360.",
        },
        { status: 500 }
      );
    }
  }

  return { POST };
}
