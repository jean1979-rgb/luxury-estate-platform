import "server-only";

import { prisma } from "@/lib/prisma";
import { lockIntelligenceVisitor } from "./session-service";
import { sendVerificationMail } from "@/lib/email/send-mail";

import {
  createIdentityChallenge,
  hashChallengeToken,
  hashChallengeEmail,
  matchesChallengeHash,
  isUsableIdentityChallenge,
  LINK_CONSENT_VERSION,
} from "./identity-challenge";

function requireEnabled() {
  if (
    process.env.INTELLIGENCE_ENABLED !== "true" ||
    process.env.CONCIERGE_PUBLIC_INTAKE_ENABLED !== "true"
  ) {
    throw new Error("IDENTITY_LINK_DISABLED");
  }
}

export async function issueConciergeIdentityChallenge(
  inquiryId: string,
  visitorCookie: string,
  consentVersion: string
): Promise<void> {
  requireEnabled();

  if (consentVersion !== LINK_CONSENT_VERSION) {
    throw new Error("LINK_CONSENT_REQUIRED");
  }

  const result = await prisma.$transaction(async tx => {
    const visitorId = await lockIntelligenceVisitor(
      tx,
      visitorCookie
    );

    if (!visitorId) {
      throw new Error("VISITOR_CONSENT_REQUIRED");
    }

    const inquiry = await tx.conciergeInquiry.findUnique({
      where: { id: inquiryId },
      include: {
        contact: {
          select: { email: true },
        },
      },
    });

    const now = new Date();

    if (
      !inquiry ||
      inquiry.source !== "WEBSITE" ||
      !inquiry.contact.email ||
      now.getTime() < inquiry.createdAt.getTime() ||
      now.getTime() - inquiry.createdAt.getTime() > 60000
    ) {
      throw new Error("INQUIRY_NOT_ELIGIBLE");
    }

    const challenge = createIdentityChallenge(
      inquiry.contact.email,
      now
    );

    await tx.conciergeIdentityChallenge.create({
      data: {
        inquiryId: inquiry.id,
        visitorId,
        tokenHash: challenge.tokenHash,
        emailHash: challenge.emailHash,
        consentVersion: challenge.consentVersion,
        createdAt: challenge.createdAt,
        expiresAt: challenge.expiresAt,
      },
    });

    return {
      email: inquiry.contact.email,
      token: challenge.token,
      tokenHash: challenge.tokenHash,
    };
  }, {
    isolationLevel: "Serializable",
  });

  try {
    await sendVerificationMail({
      to: result.email,
      subject: "Private Estates Mexico | Verificacion",
      html: `
        <h2>State Concierge</h2>
        <p>Utiliza este codigo para verificar tu correo
        y autorizar la vinculacion de tu actividad futura
        con tu solicitud comercial.</p>
        <p style="font-family:monospace;word-break:break-all">
          ${result.token}
        </p>
        <p>El codigo caduca en 15 minutos.</p>
        <p>Abre la siguiente pagina en el mismo navegador
        desde el que enviaste tu solicitud e introduce el codigo:</p>
        <p><a href="https://privateestatesmexico.com/concierge/verify-identity">
          Verificar correo
        </a></p>
        <p>Si no solicitaste esta vinculacion,
        ignora este mensaje.</p>
      `,
    });
  } catch {
    await prisma.conciergeIdentityChallenge.deleteMany({
      where: {
        tokenHash: result.tokenHash,
        consumedAt: null,
      },
    });

    throw new Error("IDENTITY_EMAIL_FAILED");
  }
}

export async function confirmConciergeIdentityLink(
  token: string,
  visitorCookie: string,
  consentVersion: string
): Promise<void> {
  requireEnabled();

  if (consentVersion !== LINK_CONSENT_VERSION) {
    throw new Error("LINK_CONSENT_REQUIRED");
  }

  const tokenHash = hashChallengeToken(token);

  await prisma.$transaction(async tx => {
    const visitorId = await lockIntelligenceVisitor(
      tx,
      visitorCookie
    );

    if (!visitorId) {
      throw new Error("VISITOR_CONSENT_REQUIRED");
    }

    const challenge =
      await tx.conciergeIdentityChallenge.findUnique({
        where: { tokenHash },
        include: {
          inquiry: {
            include: {
              contact: {
                select: { email: true },
              },
            },
          },
        },
      });

    const now = new Date();

    if (
      !challenge ||
      challenge.visitorId !== visitorId ||
      !isUsableIdentityChallenge(challenge, now) ||
      !challenge.inquiry.contact.email ||
      !matchesChallengeHash(
        hashChallengeEmail(challenge.inquiry.contact.email),
        challenge.emailHash
      )
    ) {
      throw new Error("INVALID_IDENTITY_CHALLENGE");
    }

    const consumed =
      await tx.conciergeIdentityChallenge.updateMany({
        where: {
          id: challenge.id,
          visitorId,
          consumedAt: null,
          expiresAt: { gt: now },
          consentVersion: LINK_CONSENT_VERSION,
        },
        data: { consumedAt: now },
      });

    if (consumed.count !== 1) {
      throw new Error("CHALLENGE_ALREADY_CONSUMED");
    }

    await tx.intelligenceContactLink.create({
      data: {
        visitorId,
        inquiryId: challenge.inquiryId,
        contactId: challenge.inquiry.contactId,
        evidence: "EMAIL_VERIFIED_EXPLICIT_CONSENT_V1",
        status: "ACTIVE",
        linkedAt: now,
      },
    });
  }, {
    isolationLevel: "Serializable",
  });
}
