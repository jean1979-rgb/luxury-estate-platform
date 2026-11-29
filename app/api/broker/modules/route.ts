import { NextRequest, NextResponse } from "next/server";

import {
  requireModuleActor,
  ModuleAccessError,
} from "@/lib/modules/access";

import {
  getBrokerModuleRequests,
  requestAdditionalModules,
  ModuleRequestError,
} from "@/lib/modules/requests";

import {
  ModuleSelectionError,
} from "@/lib/modules/selection";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function response(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function requireBroker() {
  const actor = await requireModuleActor();

  if (actor.role !== "BROKER") {
    throw new ModuleAccessError(
      "Acceso exclusivo para brokers.",
      403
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
    throw new ModuleRequestError(
      "Origen no autorizado.",
      403
    );
  }
}

async function readInput(req: NextRequest): Promise<unknown> {
  const contentType = (
    req.headers.get("content-type") || ""
  ).split(";")[0].trim().toLowerCase();

  if (contentType !== "application/json") {
    throw new ModuleRequestError(
      "Se requiere contenido JSON.",
      415
    );
  }

  const maxBytes = 8192;

  const declaredLength =
    req.headers.get("content-length");

  if (declaredLength !== null) {
    const length = Number(declaredLength);

    if (!Number.isSafeInteger(length) || length < 0) {
      throw new ModuleRequestError(
        "Longitud de solicitud no valida.",
        400
      );
    }

    if (length > maxBytes) {
      throw new ModuleRequestError(
        "Solicitud demasiado grande.",
        413
      );
    }
  }

  if (!req.body) {
    throw new ModuleRequestError(
      "Solicitud vacia.",
      400
    );
  }

  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
  });

  let bytes = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > maxBytes) {
        await reader.cancel().catch(() => {});

        throw new ModuleRequestError(
          "Solicitud demasiado grande.",
          413
        );
      }

      body += decoder.decode(value, {
        stream: true,
      });
    }

    body += decoder.decode();

    return JSON.parse(body);
  } catch (error) {
    if (error instanceof ModuleRequestError) {
      throw error;
    }

    throw new ModuleRequestError(
      "Contenido JSON no valido.",
      400
    );
  } finally {
    reader.releaseLock();
  }
}

function handleError(error: unknown) {
  if (
    error instanceof ModuleAccessError ||
    error instanceof ModuleRequestError
  ) {
    return response({
      ok: false,
      message: error.message,
    }, error.status);
  }

  if (error instanceof ModuleSelectionError) {
    return response({
      ok: false,
      message: error.message,
    }, 400);
  }

  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    (
      error.code === "P2002" ||
      error.code === "P2034"
    )
  ) {
    return response({
      ok: false,
      message:
        "Las autorizaciones cambiaron. Actualiza la informacion e intenta nuevamente.",
    }, 409);
  }

  console.error("BROKER_MODULE_REQUEST_FAILED");

  return response({
    ok: false,
    message: "No se pudo completar la operacion.",
  }, 500);
}

export async function GET() {
  try {
    await requireBroker();

    const modules = await getBrokerModuleRequests();

    return response({
      ok: true,
      modules,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireBroker();

    validateOrigin(req);

    const input = await readInput(req);

    const result = await requestAdditionalModules(input);

    return response({
      ok: true,
      ...result,
      message: "Solicitud enviada para revision administrativa.",
    }, 201);
  } catch (error) {
    return handleError(error);
  }
}
