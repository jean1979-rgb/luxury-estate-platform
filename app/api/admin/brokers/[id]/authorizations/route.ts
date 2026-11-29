import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";
import {
  ModuleAdminError,
  reviewUserModule,
  reviewUserAccount,
} from "@/lib/modules/admin-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function requireAdmin() {
  const actor = await requireModuleActor();

  if (actor.role !== "ADMIN") {
    throw new ModuleAccessError(
      "Acceso administrativo requerido.", 403
    );
  }

  return actor;
}

function handleError(error: unknown) {
  if (
    error instanceof ModuleAdminError ||
    error instanceof ModuleAccessError
  ) {
    return json({
      ok: false,
      message: error.message,
    }, error.status);
  }

  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "P2034"
  ) {
    return json({
      ok: false,
      message: "Conflicto de actualizacion. Intenta nuevamente.",
    }, 409);
  }

  console.error("MODULE_ADMIN_OPERATION_FAILED");

  return json({
    ok: false,
    message: "No fue posible completar la operacion.",
  }, 500);
}

function validateId(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    throw new ModuleAdminError(
      "Identificador no valido.", 400
    );
  }
}

function validateOrigin(req: NextRequest) {
  const allowed = [
    "https://privateestatesmexico.com",
    "https://www.privateestatesmexico.com",
  ];

  if (process.env.NODE_ENV === "development") {
    allowed.push(
      "http://localhost:3000",
      "http://127.0.0.1:3000"
    );
  }

  if (!allowed.includes(req.headers.get("origin") || "")) {
    throw new ModuleAdminError(
      "Origen no autorizado.", 403
    );
  }
}

async function readInput(req: NextRequest) {
  const contentType =
    req.headers.get("content-type") || "";

  if (
    contentType.split(";")[0].trim().toLowerCase()
    !== "application/json"
  ) {
    throw new ModuleAdminError(
      "Formato no admitido.", 415
    );
  }

  const reader = req.body?.getReader();

  if (!reader) {
    throw new ModuleAdminError(
      "Solicitud vacia.", 400
    );
  }

  const decoder = new TextDecoder();
  let size = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > 8192) {
        await reader.cancel();

        throw new ModuleAdminError(
          "Solicitud demasiado grande.", 413
        );
      }

      text += decoder.decode(value, {
        stream: true,
      });
    }

    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }

  let data: unknown;

  try {
    data = JSON.parse(text);
  } catch {
    throw new ModuleAdminError(
      "JSON no valido.", 400
    );
  }

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new ModuleAdminError(
      "Solicitud no valida.", 400
    );
  }

  return data as Record<string, unknown>;
}

export async function GET(
  _req: NextRequest,
  context: RouteContext
) {
  try {
    await requireAdmin();

    const { id } = await context.params;
    validateId(id);

    const user = await prisma.user.findFirst({
      where: {
        id,
        role: "BROKER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        status: true,
        role: true,
        updatedAt: true,
        moduleAccesses: {
          orderBy: { category: "asc" },
          select: {
            id: true,
            category: true,
            status: true,
            canPublish: true,
            requestMessage: true,
            reviewMessage: true,
            requestedAt: true,
            reviewedAt: true,
            reviewedById: true,
            activatedAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!user) {
      return json({
        ok: false,
        message: "Cuenta no localizada.",
      }, 404);
    }

    return json({ ok: true, user });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: RouteContext
) {
  try {
    await requireAdmin();
    validateOrigin(req);

    const { id } = await context.params;
    validateId(id);

    const input = await readInput(req);
    const { action, ...data } = input;

    if (action === "REVIEW_MODULE") {
      const item = await reviewUserModule(id, data);
      return json({ ok: true, item });
    }

    if (action === "REVIEW_ACCOUNT") {
      if (Object.keys(data).some(
        key => ![
          "status",
          "expectedUpdatedAt",
        ].includes(key)
      )) {
        throw new ModuleAdminError(
          "Campos no permitidos.", 400
        );
      }

      const user = await reviewUserAccount(
        id,
        data.status,
        data.expectedUpdatedAt
      );

      return json({ ok: true, user });
    }

    throw new ModuleAdminError(
      "Operacion no valida.", 400
    );
  } catch (error) {
    return handleError(error);
  }
}
