import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function PUT() {
  return NextResponse.json(
    {
      ok: false,
      code: "LEGACY_REQUEST_MUTATION_DISABLED",
      message: "Las solicitudes anteriores se conservan exclusivamente como historial. Utiliza el nuevo sistema de autorizaciones.",
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    }
  );
}
