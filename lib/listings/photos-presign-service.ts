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
import { LISTING_CATEGORY_ROUTES } from "@/lib/listings/category-routes";

export function createPhotosPresignHandlers(
  category: ListingCategory
) {
  const categorySlug = LISTING_CATEGORY_ROUTES[category];

  type RouteContext = {
    params: Promise<{ id: string }>;
  };

  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  const MAX_BYTES = 15 * 1024 * 1024;

  async function POST(
    request: Request,
    context: RouteContext
  ) {
    try {
      const session = await auth();

      if (!session?.user?.id) {
        return NextResponse.json(
          { ok: false, message: "Sesión requerida." },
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
        (user.role !== "ADMIN" && user.role !== "BROKER")
      ) {
        return NextResponse.json(
          { ok: false, message: "Acceso no autorizado." },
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

      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          { ok: false, message: "JSON inválido." },
          { status: 400 }
        );
      }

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
        !Object.hasOwn(allowedTypes, contentType)
      ) {
        return NextResponse.json(
          { ok: false, message: "Formato de imagen no permitido." },
          { status: 400 }
        );
      }

      if (
        typeof fileSize !== "number" ||
        !Number.isInteger(fileSize) ||
        fileSize <= 0 ||
        fileSize > MAX_BYTES
      ) {
        return NextResponse.json(
          { ok: false, message: "Tamaño de archivo inválido." },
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
          { ok: false, message: "Almacenamiento no configurado." },
          { status: 503 }
        );
      }

      const extension = allowedTypes[contentType];

      const key =
        `listings/${categorySlug}/${yacht.id}/` +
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

      const uploadUrl = await getSignedUrl(
        s3,
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          ContentType: contentType,
        }),
        { expiresIn: 300 }
      );

      const url =
        `${publicUrl.replace(/\/+$/, "")}/${key}`;

      return NextResponse.json({
        ok: true,
        uploadUrl,
        url,
        key,
        maxBytes: MAX_BYTES,
      });
    } catch (error) {
      console.error("Yacht photo presign:", error);

      return NextResponse.json(
        { ok: false, message: "No se pudo preparar la carga." },
        { status: 500 }
      );
    }
  }

  return { POST };
}
