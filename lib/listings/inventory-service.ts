import {
  hasModuleAccess,
  isModuleEnforcementEnabled,
  ModuleAccessError,
} from "@/lib/modules/access";

import "server-only";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CATEGORY_CONFIG } from "@/lib/listings/categories";
import { slugify } from "@/lib/slugify";
import type { ListingCategory } from "@/lib/listings/categories";

export function createInventoryHandlers(
  category: ListingCategory
) {
  async function getAuthorizedUser() {
    const session = await auth();

    if (!session?.user?.id) {
      return null;
    }

    if (
      session.user.role !== "ADMIN" &&
      session.user.role !== "BROKER"
    ) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, status: true },
    });

    if (
      !user ||
      user.status !== "ACTIVE" ||
      !["ADMIN", "BROKER"].includes(user.role)
    ) {
      return null;
    }

    if (
      user.role === "BROKER" &&
      isModuleEnforcementEnabled()
    ) {
      try {
        const allowed = await hasModuleAccess(
          {
            id: user.id,
            role: "BROKER",
            status: "ACTIVE",
          },
          category
        );

        if (!allowed) return null;
      } catch (error) {
        if (error instanceof ModuleAccessError) {
          return null;
        }

        throw error;
      }
    }

    return user;
  }

  async function GET() {
    try {
      const user = await getAuthorizedUser();

      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Acceso no autorizado." },
          { status: 401 }
        );
      }

      const items = await prisma.listing.findMany({
        where: {
          category,
          ...(user.role === "ADMIN"
            ? {}
            : { ownerId: user.id }),
        },
        orderBy: { updatedAt: "desc" },
      });

      return NextResponse.json({ ok: true, items });
    } catch (error) {
      console.error("Inventory GET:", error);

      return NextResponse.json(
        { ok: false, message: "Error al consultar el inventario." },
        { status: 500 }
      );
    }
  }

  async function POST(request: Request) {
    try {
      const user = await getAuthorizedUser();

      if (!user) {
        return NextResponse.json(
          { ok: false, message: "Acceso no autorizado." },
          { status: 401 }
        );
      }

      const body = await request.json();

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

      const title =
        typeof body.title === "string"
          ? body.title.trim()
          : "";

      if (!title || title.length > 200) {
        return NextResponse.json(
          {
            ok: false,
            message: "Título requerido (máximo 200 caracteres).",
          },
          { status: 400 }
        );
      }

      const readText = (value: unknown, max = 500) => {
        if (value == null || value === "") return null;
        if (typeof value !== "string") {
          throw new Error("Campo de texto inválido.");
        }
        const text = value.trim();
        if (text.length > max) {
          throw new Error("Campo demasiado largo.");
        }
        return text || null;
      };

      const currency =
        typeof body.currency === "string"
          ? body.currency.trim().toUpperCase()
          : "MXN";

      if (!["MXN", "USD", "EUR"].includes(currency)) {
        return NextResponse.json(
          { ok: false, message: "Moneda inválida." },
          { status: 400 }
        );
      }

      const inputSpecs = body.specifications ?? {};

      if (
        typeof inputSpecs !== "object" ||
        Array.isArray(inputSpecs) ||
        inputSpecs === null
      ) {
        return NextResponse.json(
          { ok: false, message: "Especificaciones inválidas." },
          { status: 400 }
        );
      }

      const specifications: Record<string, string | number> = {};

      for (const field of CATEGORY_CONFIG[category].fields) {
        const value = inputSpecs[field.key];

        if (value === undefined || value === null || value === "") {
          continue;
        }

        if (field.type === "number") {
          if (
            (typeof value !== "number" &&
              typeof value !== "string") ||
            String(value).trim() === ""
          ) {
            throw new Error(
              `Valor numérico inválido: ${field.label}`
            );
          }

          const number = Number(value);

          if (!Number.isFinite(number) || number < 0) {
            throw new Error(
              `Valor numérico inválido: ${field.label}`
            );
          }

          specifications[field.key] = number;
        } else {
          if (typeof value !== "string") {
            throw new Error(
              `Valor inválido: ${field.label}`
            );
          }

          const text = value.trim();

          if (text.length > 200) {
            throw new Error(
              `Valor demasiado largo: ${field.label}`
            );
          }

          if (
            field.type === "select" &&
            field.options &&
            !field.options.includes(text)
          ) {
            throw new Error(
              `Opción inválida: ${field.label}`
            );
          }

          specifications[field.key] = text;
        }
      }

      const baseSlug =
        slugify(title).slice(0, 100) || category.toLowerCase().replace(/_/g, "-");

      const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;

      const item = await prisma.listing.create({
        data: {
          ownerId: user.id,
          category,
          title,
          slug,
          description: readText(body.description, 10000),
          price: readText(body.price, 100),
          currency,
          location: readText(body.location, 300),
          coverImage: null,
          specifications,
          status: "DRAFT",
        },
      });

      return NextResponse.json(
        { ok: true, item },
        { status: 201 }
      );
    } catch (error) {
      console.error("Inventory POST:", error);

      if (error instanceof SyntaxError) {
        return NextResponse.json(
          { ok: false, message: "JSON inválido." },
          { status: 400 }
        );
      }

      if (
        error instanceof Error &&
        (
          error.message.startsWith("Campo") ||
          error.message.startsWith("Valor") ||
          error.message.startsWith("Opción")
        )
      ) {
        return NextResponse.json(
          { ok: false, message: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { ok: false, message: "No se pudo guardar el activo." },
        { status: 500 }
      );
    }
  }

  return { GET, POST };
}
