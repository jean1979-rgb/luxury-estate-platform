import { NextRequest, NextResponse } from "next/server";
import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const isApi =
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/");

  const headers = {
    "Cache-Control": "private, no-store",
  };

  try {
    const actor = await requireModuleActor();

    if (actor.role !== "ADMIN") {
      throw new ModuleAccessError(
        "Acceso restringido a administradores.",
        403
      );
    }

    return NextResponse.next();

  } catch (error) {
    if (error instanceof ModuleAccessError) {
      if (isApi) {
        return NextResponse.json(
          {
            error: error.status === 401
              ? "No autenticado"
              : "Acceso restringido a administradores",
          },
          {
            status: error.status,
            headers,
          }
        );
      }

      return NextResponse.redirect(
        new URL(
          error.status === 401
            ? "/broker/login"
            : "/broker",
          request.url
        )
      );
    }

    console.error(
      "[ADMIN_ACCESS] No se pudo verificar la autorizacion."
    );

    if (isApi) {
      return NextResponse.json(
        { error: "Servicio de autorizacion no disponible." },
        {
          status: 503,
          headers,
        }
      );
    }

    return new NextResponse(
      "Servicio de autorizacion no disponible.",
      {
        status: 503,
        headers,
      }
    );
  }
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
