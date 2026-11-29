import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function redirectToLogin(req: Request, query: string) {
  const response = NextResponse.redirect(
    new URL("/broker/login?" + query, req.url)
  );

  response.headers.set(
    "Cache-Control",
    "private, no-store"
  );

  response.headers.set(
    "Referrer-Policy",
    "no-referrer"
  );

  return response;
}

export async function GET(req: Request) {
  try {
    const token = new URL(req.url).searchParams.get("token");

    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      return redirectToLogin(req, "error=invalid_token");
    }

    const verified = await prisma.$transaction(async tx => {
      const now = new Date();

      const found = await tx.emailVerificationToken.findUnique({
        where: { token },
        select: {
          userId: true,
          expiresAt: true,
        },
      });

      if (!found || found.expiresAt <= now) {
        return false;
      }

      const consumed = await tx.emailVerificationToken.deleteMany({
        where: {
          token,
          userId: found.userId,
          expiresAt: { gt: now },
        },
      });

      if (consumed.count !== 1) {
        return false;
      }

      await tx.user.updateMany({
        where: {
          id: found.userId,
          emailVerified: null,
        },
        data: {
          emailVerified: now,
        },
      });

      return true;
    });

    if (!verified) {
      return redirectToLogin(req, "error=expired_token");
    }

    return redirectToLogin(req, "verified=1");

  } catch {
    console.error("VERIFY_EMAIL_ERROR");

    return redirectToLogin(req, "error=server");
  }
}
