import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const safeProfileSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  brokerProfile: {
    select: {
      businessName: true,
      city: true,
      phone: true,
    },
  },
} satisfies Prisma.UserSelect;

const updateSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  email: z.string().trim().email().max(254).optional(),
  businessName: z.string().trim().min(2).max(160).optional(),
  city: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(40).optional(),
}).strict();

class ProfileError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

function reply(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function handleError(error: unknown) {
  if (
    error instanceof ModuleAccessError ||
    error instanceof ProfileError
  ) {
    return reply({
      ok: false,
      message: error.message,
    }, error.status);
  }

  if (error instanceof z.ZodError) {
    return reply({
      ok: false,
      message: "Datos de perfil invalidos.",
    }, 400);
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ["P2002", "P2034"].includes(error.code)
  ) {
    return reply({
      ok: false,
      message: "El perfil cambio. Recarga e intenta nuevamente.",
    }, 409);
  }

  return reply({
    ok: false,
    message: "No se pudo procesar el perfil.",
  }, 500);
}

async function requireBroker(
  db: Prisma.TransactionClient = prisma
) {
  const actor = await requireModuleActor(db);

  if (actor.role !== "BROKER") {
    throw new ProfileError(
      "Acceso exclusivo para brokers.",
      403
    );
  }

  return actor;
}

function requireOrigin(req: NextRequest) {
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

  const origin = req.headers.get("origin");

  if (!origin || !allowed.includes(origin)) {
    throw new ProfileError("Origen no autorizado.", 403);
  }
}

async function readInput(req: NextRequest) {
  const mime = req.headers.get("content-type")
    ?.split(";")[0].trim().toLowerCase();

  if (mime !== "application/json") {
    throw new ProfileError(
      "Formato de solicitud no permitido.",
      415
    );
  }

  const limit = 8192;
  const declared = req.headers.get("content-length");

  if (declared !== null) {
    const length = Number(declared);

    if (!Number.isSafeInteger(length) || length < 0) {
      throw new ProfileError("Longitud invalida.", 400);
    }

    if (length > limit) {
      throw new ProfileError("Solicitud demasiado grande.", 413);
    }
  }

  const reader = req.body?.getReader();

  if (!reader) {
    throw new ProfileError("Solicitud vacia.", 400);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      total += value.byteLength;

      if (total > limit) {
        await reader.cancel();
        throw new ProfileError(
          "Solicitud demasiado grande.",
          413
        );
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  let body: unknown;

  try {
    body = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        Buffer.concat(chunks)
      )
    );
  } catch {
    throw new ProfileError("JSON invalido.", 400);
  }

  return updateSchema.parse(body);
}

export async function GET() {
  try {
    const actor = await requireBroker();

    const user = await prisma.user.findFirst({
      where: {
        id: actor.id,
        role: "BROKER",
        status: "ACTIVE",
      },
      select: safeProfileSelect,
    });

    if (!user) {
      throw new ProfileError("Cuenta no autorizada.", 403);
    }

    return reply({ ok: true, user });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    requireOrigin(req);
    await requireBroker();

    const data = await readInput(req);

    const user = await prisma.$transaction(
      async tx => {
        const actor = await requireBroker(tx);

        const current = await tx.user.findUnique({
          where: { id: actor.id },
          select: safeProfileSelect,
        });

        if (!current) {
          throw new ProfileError(
            "Cuenta no autorizada.",
            403
          );
        }

        if (
          data.email !== undefined &&
          data.email.toLowerCase() !==
            current.email.toLowerCase()
        ) {
          throw new ProfileError(
            "El cambio de correo requiere una nueva verificacion.",
            409
          );
        }

        return tx.user.update({
          where: {
            id: actor.id,
            role: "BROKER",
            status: "ACTIVE",
          },
          data: {
            name: data.name,
            brokerProfile: {
              upsert: {
                create: {
                  businessName:
                    data.businessName ||
                    current.name ||
                    current.email.split("@")[0],
                  slug:
                    "broker-" +
                    actor.id.slice(0, 8).toLowerCase(),
                  city: data.city || "CDMX",
                  phone: data.phone || "",
                  approved: false,
                  canPublish: false,
                  tokkoEnabled: false,
                },
                update: {
                  businessName: data.businessName,
                  city: data.city,
                  phone: data.phone,
                },
              },
            },
          },
          select: safeProfileSelect,
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5000,
        timeout: 15000,
      }
    );

    return reply({ ok: true, user });
  } catch (error) {
    return handleError(error);
  }
}
