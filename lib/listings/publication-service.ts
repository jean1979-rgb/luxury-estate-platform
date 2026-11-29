import {
  requireModulePublishAccess,
  isModuleEnforcementEnabled,
  ModuleAccessError,
} from "@/lib/modules/access";

import "server-only";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ListingCategory } from "@/lib/listings/categories";

export function createPublicationHandlers(
  category: ListingCategory
) {
  type Context = {
    params: Promise<{ id: string }>;
  };

  async function PATCH(
    request: Request,
    context: Context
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
          role: true,
          status: true,
        },
      });

      if (
        !user ||
        user.role !== "ADMIN" ||
        user.status !== "ACTIVE"
      ) {
        return NextResponse.json(
          { ok: false, message: "Acceso restringido." },
          { status: 403 }
        );
      }

      if (isModuleEnforcementEnabled()) {
        try {
          await requireModulePublishAccess(category);
        } catch (error) {
          if (error instanceof ModuleAccessError) {
            return NextResponse.json(
              {
                ok: false,
                message: "Publicacion no autorizada.",
              },
              { status: error.status }
            );
          }

          throw error;
        }
      }

      const { id } = await context.params;

      const body: unknown = await request.json().catch(() => null);

      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
      ) {
        return NextResponse.json(
          { ok: false, message: "Solicitud inválida." },
          { status: 400 }
        );
      }

      const status = (body as Record<string, unknown>).status;

      if (status !== "DRAFT" && status !== "PUBLISHED") {
        return NextResponse.json(
          { ok: false, message: "Estado no permitido." },
          { status: 400 }
        );
      }

      const yacht = await prisma.listing.findFirst({
        where: {
          id,
          category,
        },
        select: {
          id: true,
          title: true,
          description: true,
          coverImage: true,
          gallery: true,
          status: true,
          updatedAt: true,
        },
      });

      if (!yacht) {
        return NextResponse.json(
          { ok: false, message: "Activo no encontrado." },
          { status: 404 }
        );
      }

      if (status === "PUBLISHED") {
        const missing: string[] = [];

        if (!yacht.title.trim()) {
          missing.push("Título");
        }

        if (!yacht.description?.trim()) {
          missing.push("Descripción");
        }

        if (!yacht.coverImage?.trim()) {
          missing.push("Portada");
        }

        const gallery = yacht.gallery;

        const validCover =
          Array.isArray(gallery) &&
          gallery.some(
            (photo) =>
              photo !== null &&
              typeof photo === "object" &&
              !Array.isArray(photo) &&
              photo.url === yacht.coverImage
          );

        if (!validCover) {
          missing.push("Portada vinculada a la galería");
        }

        if (missing.length > 0) {
          return NextResponse.json(
            {
              ok: false,
              message: "Completa los requisitos de publicación.",
              missing,
            },
            { status: 400 }
          );
        }
      }

      const result = await prisma.listing.updateMany({
        where: {
          id,
          category,
          updatedAt: yacht.updatedAt,
        },
        data: { status },
      });

      if (result.count !== 1) {
        return NextResponse.json(
          {
            ok: false,
            message: "El activo fue modificado. Recarga la página.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json({
        ok: true,
        id,
        status,
        message:
          status === "PUBLISHED"
            ? "Activo publicado correctamente."
            : "Activo retirado de publicación.",
      });
    } catch (error) {
      console.error("Asset publication:", error);

      return NextResponse.json(
        {
          ok: false,
          message: "No se pudo cambiar la publicación.",
        },
        { status: 500 }
      );
    }
  }

  return { PATCH };
}
