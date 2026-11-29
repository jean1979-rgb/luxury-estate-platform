import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      code: "LEGACY_REGISTRATION_DISABLED",
      message: "Utiliza el registro directo de Private Estates Mexico.",
      registrationUrl: "/broker/register",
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
