import {
  hasModuleAccess,
  isModuleEnforcementEnabled,
  ModuleAccessError,
} from "@/lib/modules/access";

import "server-only";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CATEGORY_CONFIG } from "@/lib/listings/categories";
import type { ListingCategory } from "@/lib/listings/categories";

export function createAssetHandlers(
  category: ListingCategory
) {
  type RouteContext = {
    params: Promise<{ id: string }>;
  };

  async function GET(
    _request: Request,
    context: RouteContext
  ) {
    try {
      const session = await auth();

      if (
        !session?.user?.id ||
        (session.user.role !== "ADMIN" &&
          session.user.role !== "BROKER")
      ) {
        return NextResponse.json(
          { ok: false, message: "Acceso no autorizado." },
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
          { ok: false, message: "Acceso no autorizado." },
          { status: 401 }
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
            {
              ok: false,
              message: "Modulo no autorizado.",
            },
            { status: 403 }
          );
        }
      }

      const { id } = await context.params;

      if (!id) {
        return NextResponse.json(
          { ok: false, message: "ID requerido." },
          { status: 400 }
        );
      }

      const item = await prisma.listing.findFirst({
        where: {
          id,
          category,
          ...(user.role === "ADMIN"
            ? {}
            : { ownerId: user.id }),
        },
      });

      if (!item) {
        return NextResponse.json(
          { ok: false, message: "Activo no encontrado." },
          { status: 404 }
        );
      }

      return NextResponse.json({
        ok: true,
        item,
      });
    } catch (error) {
      console.error("Asset GET:", error);

      return NextResponse.json(
        {
          ok: false,
          message: "No se pudo consultar el activo.",
        },
        { status: 500 }
      );
    }
  }


  async function PATCH(
    request: Request,
    context: RouteContext
  ) {
    try {
      const session = await auth();

      if (
        !session?.user?.id ||
        (session.user.role !== "ADMIN" &&
          session.user.role !== "BROKER")
      ) {
        return NextResponse.json(
          { ok: false, message: "Acceso no autorizado." },
          { status: 401 }
        );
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
        return NextResponse.json(
          { ok: false, message: "Acceso no autorizado." },
          { status: 401 }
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
            {
              ok: false,
              message: "Modulo no autorizado.",
            },
            { status: 403 }
          );
        }
      }

      const { id } = await context.params;

      if (!id) {
        return NextResponse.json(
          { ok: false, message: "ID requerido." },
          { status: 400 }
        );
      }

      const existing = await prisma.listing.findFirst({
        where: {
          id,
          category,
          ...(user.role === "ADMIN"
            ? {}
            : { ownerId: user.id }),
        },
        select: { id: true, specifications: true, updatedAt: true },
      });

      if (!existing) {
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

      const allowed = [
        "title",
        "description",
        "price",
        "currency",
        "location",
        "specifications",
      ];

      const unexpected = Object.keys(input).filter(
        key => !allowed.includes(key)
      );

      if (unexpected.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            message: "Campos no permitidos: " +
              unexpected.join(", "),
          },
          { status: 400 }
        );
      }

      const data: {
        title?: string;
        description?: string | null;
        price?: string | null;
        currency?: string;
        location?: string | null;
        specifications?: Prisma.InputJsonObject;
      } = {};

      if ("title" in input) {
        if (
          typeof input.title !== "string" ||
          !input.title.trim() ||
          input.title.trim().length > 200
        ) {
          return NextResponse.json(
            { ok: false, message: "Título inválido." },
            { status: 400 }
          );
        }

        data.title = input.title.trim();
      }

      for (const [key, max] of [
        ["description", 10000],
        ["price", 100],
        ["location", 300],
      ] as const) {
        if (!(key in input)) continue;

        const value = input[key];

        if (value !== null && typeof value !== "string") {
          return NextResponse.json(
            { ok: false, message: "Campo inválido: " + key },
            { status: 400 }
          );
        }

        const text = typeof value === "string"
          ? value.trim()
          : "";

        if (text.length > max) {
          return NextResponse.json(
            { ok: false, message: "Campo demasiado largo: " + key },
            { status: 400 }
          );
        }

        data[key] = text || null;
      }

      if ("currency" in input) {
        if (
          typeof input.currency !== "string" ||
          !["MXN", "USD", "EUR"].includes(
            input.currency.trim().toUpperCase()
          )
        ) {
          return NextResponse.json(
            { ok: false, message: "Moneda inválida." },
            { status: 400 }
          );
        }

        data.currency = input.currency.trim().toUpperCase();
      }

      if ("specifications" in input) {
        const specs = input.specifications;

        if (
          !specs ||
          typeof specs !== "object" ||
          Array.isArray(specs)
        ) {
          return NextResponse.json(
            { ok: false, message: "Especificaciones inválidas." },
            { status: 400 }
          );
        }

        const values = specs as Record<string, unknown>;
        const fields = CATEGORY_CONFIG[category].fields;

        const allowedSpecs = new Set(
          fields.map(field => field.key)
        );

        if (
          Object.keys(values).some(
            key => !allowedSpecs.has(key)
          )
        ) {
          return NextResponse.json(
            { ok: false, message: "Especificación desconocida." },
            { status: 400 }
          );
        }

        const normalized: Record<string, string | number> = {};

        for (const field of fields) {
          const value = values[field.key];

          if (
            value === undefined ||
            value === null ||
            value === ""
          ) {
            continue;
          }

          if (field.type === "number") {
            if (
              (typeof value !== "number" &&
                typeof value !== "string") ||
              String(value).trim() === ""
            ) {
              return NextResponse.json(
                { ok: false, message: "Número inválido: " + field.label },
                { status: 400 }
              );
            }

            const number = Number(value);

            if (!Number.isFinite(number) || number < 0) {
              return NextResponse.json(
                { ok: false, message: "Número inválido: " + field.label },
                { status: 400 }
              );
            }

            normalized[field.key] = number;
          } else {
            if (
              typeof value !== "string" ||
              value.trim().length > 200
            ) {
              return NextResponse.json(
                { ok: false, message: "Valor inválido: " + field.label },
                { status: 400 }
              );
            }

            const text = value.trim();

            if (
              field.type === "select" &&
              field.options &&
              !field.options.includes(text)
            ) {
              return NextResponse.json(
                { ok: false, message: "Opción inválida: " + field.label },
                { status: 400 }
              );
            }

            if (text) normalized[field.key] = text;
          }
        }

        const current = existing.specifications;
        const preserved =
          current && typeof current === 'object' && !Array.isArray(current)
            ? { ...current }
            : {};

        for (const field of fields) {
          delete preserved[field.key];
        }

        data.specifications = {
            ...(preserved as Prisma.InputJsonObject),
            ...normalized,
          };
      }

      if (Object.keys(data).length === 0) {
        return NextResponse.json(
          { ok: false, message: "No hay cambios para guardar." },
          { status: 400 }
        );
      }

      const result = await prisma.listing.updateMany({
        where: {
          id,
          category,
            updatedAt: existing.updatedAt,
          ...(user.role === "ADMIN"
            ? {}
            : { ownerId: user.id }),
        },
        data,
      });

      if (result.count !== 1) {
        return NextResponse.json(
          { ok: false, message: "Activo no encontrado." },
          { status: 404 }
        );
      }

      const item = await prisma.listing.findUnique({
        where: { id },
      });

      return NextResponse.json({ ok: true, item });
    } catch (error) {
      console.error("Asset PATCH:", error);

      return NextResponse.json(
        { ok: false, message: "No se pudo actualizar el activo." },
        { status: 500 }
      );
    }
  }

  return { GET, PATCH };
}
