import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/email/send-mail";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TOKEN_LIFETIME = 24 * 60 * 60 * 1000;
const RESEND_INTERVAL = 5 * 60 * 1000;
const MAX_BODY_BYTES = 2048;

const schema = z.object({
  email: z.string().trim().email().max(254),
}).strict();

function reply(body: object, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function accepted() {
  return reply({
    ok: true,
    message:
      "Si tu cuenta requiere verificacion, recibiras un correo. Revisa tambien tu carpeta de spam.",
  }, 202);
}

function allowedOrigin(req: Request) {
  const origin = req.headers.get("origin");

  const allowed = new Set([
    "https://privateestatesmexico.com",
    "https://www.privateestatesmexico.com",
  ]);

  if (process.env.NODE_ENV === "development") {
    allowed.add("http://localhost:3000");
    allowed.add("http://127.0.0.1:3000");
  }

  return origin !== null && allowed.has(origin);
}

async function readBody(req: Request): Promise<unknown> {
  if (!req.body) throw new Error("EMPTY_BODY");

  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }

      text += decoder.decode(value, { stream: true });
    }

    text += decoder.decode();

    return JSON.parse(text);
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: Request) {
  if (!allowedOrigin(req)) {
    return reply(
      { ok: false, message: "Solicitud no permitida." },
      403
    );
  }

  if (
    req.headers.get("content-type")?.split(";")[0].trim()
    !== "application/json"
  ) {
    return reply(
      { ok: false, message: "Formato no permitido." },
      415
    );
  }

  let email: string;

  try {
    const data = schema.parse(await readBody(req));
    email = data.email.toLowerCase();
  } catch (error) {
    const tooLarge =
      error instanceof Error &&
      error.message === "BODY_TOO_LARGE";

    return reply(
      { ok: false, message: "Solicitud invalida." },
      tooLarge ? 413 : 400
    );
  }

  try {
    const delivery = await prisma.$transaction(async tx => {
      const lockKey = "broker-verification:" + email;

      await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(
          hashtextextended(${lockKey}, 0)
        )::text
      `;

      const user = await tx.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          emailVerified: true,
        },
      });

      if (
        !user ||
        user.role !== "BROKER" ||
        user.status !== "PENDING" ||
        user.emailVerified
      ) {
        return null;
      }

      const now = Date.now();

      const recent = await tx.emailVerificationToken.findFirst({
        where: {
          userId: user.id,
          expiresAt: {
            gt: new Date(
              now + TOKEN_LIFETIME - RESEND_INTERVAL
            ),
          },
        },
        select: { token: true },
      });

      if (recent) return null;

      const token = randomBytes(32).toString("hex");

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          token,
          expiresAt: new Date(now + TOKEN_LIFETIME),
        },
      });

      await tx.emailVerificationToken.deleteMany({
        where: {
          userId: user.id,
          expiresAt: { lte: new Date() },
        },
      });

      return {
        email: user.email,
        token,
      };
    });

    if (!delivery) return accepted();

    const baseUrl =
      process.env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : "https://privateestatesmexico.com";

    const url = new URL(
      "/api/broker/verify-email",
      baseUrl
    );

    url.searchParams.set("token", delivery.token);

    const html = [
      "<h2>Private Estates Mexico</h2>",
      "<p>Confirma tu correo electronico mediante el siguiente enlace:</p>",
      '<p><a href="' + url.toString() + '">Verificar correo</a></p>',
      "<p>El enlace caduca en 24 horas.</p>",
      "<p>La verificacion no activa tu cuenta ni concede permisos.</p>",
      "<p>Si no solicitaste este correo, puedes ignorarlo.</p>",
    ].join("");

    await sendMail({
      to: delivery.email,
      subject: "Verifica tu correo - Private Estates Mexico",
      html,
    });

    return accepted();

  } catch {
    console.error("RESEND_VERIFICATION_ERROR");
    return accepted();
  }
}
