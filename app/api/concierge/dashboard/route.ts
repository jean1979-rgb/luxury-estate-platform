import { NextResponse } from "next/server";

import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergeDashboard,
} from "@/lib/concierge/dashboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = {
    "Cache-Control": "private, no-store",
  };

  try {
    const actor = await requireConciergeActor();
    const dashboard =
      await getConciergeDashboard(actor);

    return NextResponse.json(
      {
        ok: true,
        dashboard,
      },
      { headers }
    );

  } catch (error) {
    if (error instanceof ConciergeAccessError) {
      return NextResponse.json(
        {
          ok: false,
          message: error.message,
        },
        {
          status: error.status,
          headers,
        }
      );
    }

    console.error("Concierge dashboard failed");

    return NextResponse.json(
      {
        ok: false,
        message:
          "No se pudo consultar el dashboard.",
      },
      {
        status: 500,
        headers,
      }
    );
  }
}
