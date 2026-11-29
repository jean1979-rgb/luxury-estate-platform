import { readR2Variable } from "@/lib/storage/r2-config";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ModuleAccessError } from "@/lib/modules/access";
import {
  getAuthorizedRealEstateProperty,
} from "@/lib/modules/real-estate-access";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const VIDEO_TYPES = new Map([
  ["video/mp4", "mp4"],
  ["video/quicktime", "mov"],
  ["video/webm", "webm"],
  ["video/x-m4v", "m4v"],
]);

const KINDS = new Set([
  "cover",
  "gallery",
  "scenes360",
  "video",
  "videos",
]);

function reply(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export async function POST(
  req: Request,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      return reply(
        { ok: false, error: "Propiedad invalida." },
        400
      );
    }

    const property =
      await getAuthorizedRealEstateProperty(id);

    if (!property) {
      return reply(
        { ok: false, error: "Propiedad no encontrada." },
        404
      );
    }

    const origin = req.headers.get("origin");

    const allowedOrigins = new Set([
      "https://privateestatesmexico.com",
      "https://www.privateestatesmexico.com",
    ]);

    if (process.env.NODE_ENV === "development") {
      allowedOrigins.add("http://localhost:3000");
      allowedOrigins.add("http://127.0.0.1:3000");
    }

    if (!origin || !allowedOrigins.has(origin)) {
      return reply(
        { ok: false, error: "Origen no autorizado." },
        403
      );
    }

    const requestType = req.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (requestType !== "application/json") {
      return reply(
        { ok: false, error: "Formato invalido." },
        415
      );
    }

    const reader = req.body?.getReader();

    if (!reader) {
      return reply(
        { ok: false, error: "Solicitud invalida." },
        400
      );
    }

    const decoder = new TextDecoder();
    let raw = "";
    let bytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        bytes += value.byteLength;

        if (bytes > 8192) {
          await reader.cancel();

          return reply(
            { ok: false, error: "Solicitud demasiado grande." },
            413
          );
        }

        raw += decoder.decode(value, { stream: true });
      }

      raw += decoder.decode();
    } finally {
      reader.releaseLock();
    }

    let body;

    try {
      body = JSON.parse(raw);
    } catch {
      return reply(
        { ok: false, error: "JSON invalido." },
        400
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return reply(
        { ok: false, error: "Solicitud invalida." },
        400
      );
    }

    const { kind, contentType, fileName, size } = body;

    if (
      typeof kind !== "string" ||
      !KINDS.has(kind) ||
      typeof contentType !== "string" ||
      typeof fileName !== "string" ||
      !fileName.trim() ||
      fileName.length > 255
    ) {
      return reply(
        { ok: false, error: "Archivo invalido." },
        400
      );
    }

    const isVideo = kind === "video" || kind === "videos";

    const extension = (
      isVideo ? VIDEO_TYPES : IMAGE_TYPES
    ).get(contentType);

    if (!extension) {
      return reply(
        { ok: false, error: "Tipo de archivo no permitido." },
        415
      );
    }

    const maxSize = isVideo
      ? 500 * 1024 * 1024
      : kind === "scenes360"
        ? 80 * 1024 * 1024
        : 30 * 1024 * 1024;

    if (
      typeof size !== "number" ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > maxSize
    ) {
      return reply(
        { ok: false, error: "Tamano de archivo no permitido." },
        413
      );
    }

    const accountId = readR2Variable("R2_ACCOUNT_ID");
    const accessKeyId = readR2Variable("R2_ACCESS_KEY_ID");
    const secretAccessKey = readR2Variable("R2_SECRET_ACCESS_KEY");
    const bucket = readR2Variable("R2_BUCKET");
    const publicUrl = readR2Variable("R2_PUBLIC_URL");

    if (
      !accountId ||
      !accessKeyId ||
      !secretAccessKey ||
      !bucket ||
      !publicUrl
    ) {
      return reply(
        { ok: false, error: "Almacenamiento no configurado." },
        503
      );
    }

    const folder = isVideo ? "videos" : kind;

    const key =
      `real-estate/${property.id}/${folder}/` +
      `${randomUUID()}.${extension}`;

    const s3 = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: size,
      }),
      {
        expiresIn: 600,
        signableHeaders: new Set([
          "content-type",
          "content-length",
        ]),
      }
    );

    let base = publicUrl.trim();

    while (base.endsWith("/")) {
      base = base.slice(0, -1);
    }

    const url = `${base}/${key}`;

    return reply({
      ok: true,
      uploadUrl,
      url,
      key,
    });

  } catch (error) {
    if (error instanceof ModuleAccessError) {
      return reply(
        { ok: false, error: "Acceso no autorizado." },
        error.status
      );
    }

    return reply(
      { ok: false, error: "No se pudo preparar la carga." },
      500
    );
  }
}
