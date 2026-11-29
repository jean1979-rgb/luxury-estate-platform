import { ModuleAccessError } from "@/lib/modules/access";
import {
  getAuthorizedRealEstateProperty,
} from "@/lib/modules/real-estate-access";

export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextRequest, NextResponse } from "next/server";
import { getScenes, replaceScenes } from "@/lib/services/scenes";

type RouteContext = {
  params: Promise<{ propertyId: string }>;
};

export async function GET(_: NextRequest, context: RouteContext) {
  const { propertyId } = await context.params;

  try {
    const property = await getAuthorizedRealEstateProperty(
      propertyId
    );

    if (!property) {
      return NextResponse.json(
        { ok: false, message: "Propiedad no encontrada." },
        {
          status: 404,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return NextResponse.json(
        { ok: false, message: "Acceso no autorizado." },
        {
          status: error.status,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    throw error;
  }

  const scenes = await getScenes(propertyId);
  return NextResponse.json({ ok: true, scenes });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { propertyId } = await context.params;

  try {
    const property = await getAuthorizedRealEstateProperty(
      propertyId
    );

    if (!property) {
      return NextResponse.json(
        { ok: false, message: "Propiedad no encontrada." },
        {
          status: 404,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return NextResponse.json(
        { ok: false, message: "Acceso no autorizado." },
        {
          status: error.status,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    throw error;
  }

  const body = await req.json();

  if (!Array.isArray(body?.scenes)) {
    return NextResponse.json(
      { ok: false, message: "Escenas invalidas." },
      { status: 400 }
    );
  }

  try {
    const count = await replaceScenes(propertyId, body.scenes);

    return NextResponse.json({ ok: true, count });
  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return NextResponse.json(
        { ok: false, message: "Acceso no autorizado." },
        {
          status: error.status,
          headers: { "Cache-Control": "private, no-store" },
        }
      );
    }

    throw error;
  }
}
