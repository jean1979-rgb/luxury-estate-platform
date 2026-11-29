import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      code: "LEGACY_REGISTRATION_DISABLED",
      message:
        "Este procedimiento de registro ya no esta disponible. Utiliza el registro directo o contacta con administracion si ya tienes una cuenta.",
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
