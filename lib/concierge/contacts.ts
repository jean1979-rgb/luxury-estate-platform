import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class ConciergeContactError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "INVALID_CONTACT"
      | "IDENTITY_CONFLICT"
      | "CONCURRENT_UPDATE"
  ) {
    super(message);
    this.name = "ConciergeContactError";
  }
}

export type ConciergeContactInput = {
  fullName: string;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  preferredLanguage?: string | null;
  preferredChannel?: string | null;
  consentAccepted?: boolean;
  consentVersion?: string | null;
  marketingConsent?: boolean;
};

function optionalText(
  value: unknown,
  maxLength: number
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ConciergeContactError(
      "Formato de texto invalido.",
      "INVALID_CONTACT"
    );
  }

  const normalized = value.trim();

  if (normalized.length > maxLength) {
    throw new ConciergeContactError(
      "Longitud de texto no permitida.",
      "INVALID_CONTACT"
    );
  }

  return normalized || null;
}

export function normalizeConciergeEmail(
  value: unknown
): string | null {
  const email = optionalText(value, 254)?.toLowerCase();

  if (!email) return null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ConciergeContactError(
      "Correo electronico invalido.",
      "INVALID_CONTACT"
    );
  }

  return email;
}

export function normalizeConciergePhone(
  value: unknown
): string | null {
  const raw = optionalText(value, 50);

  if (!raw) return null;

  let phone = raw.replace(/[\s().-]/g, "");

  if (phone.startsWith("00")) {
    phone = "+" + phone.slice(2);
  }

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new ConciergeContactError(
      "Usa un telefono con codigo internacional, por ejemplo +52.",
      "INVALID_CONTACT"
    );
  }

  return phone;
}

export function normalizeConciergeContact(
  input: ConciergeContactInput
) {
  const fullName = optionalText(input.fullName, 160)
    ?.replace(/\s+/g, " ");

  if (!fullName || fullName.length < 2) {
    throw new ConciergeContactError(
      "El nombre del contacto es obligatorio.",
      "INVALID_CONTACT"
    );
  }

  const email = normalizeConciergeEmail(input.email);
  const phone = normalizeConciergePhone(input.phone);

  if (!email && !phone) {
    throw new ConciergeContactError(
      "Proporciona un correo o telefono.",
      "INVALID_CONTACT"
    );
  }

  const country =
    optionalText(input.country, 80);

  const preferredLanguage =
    optionalText(input.preferredLanguage, 10) || "es";

  if (!/^[a-z]{2}(?:-[A-Z]{2})?$/.test(preferredLanguage)) {
    throw new ConciergeContactError(
      "Idioma no valido.",
      "INVALID_CONTACT"
    );
  }

  const preferredChannel =
    optionalText(input.preferredChannel, 20)
      ?.toUpperCase() || null;

  if (
    preferredChannel &&
    !["WHATSAPP", "EMAIL", "PHONE"].includes(
      preferredChannel
    )
  ) {
    throw new ConciergeContactError(
      "Canal de contacto no permitido.",
      "INVALID_CONTACT"
    );
  }

  const consentVersion =
    optionalText(input.consentVersion, 80);

  if (input.consentAccepted === true && !consentVersion) {
    throw new ConciergeContactError(
      "Falta la version del aviso de privacidad.",
      "INVALID_CONTACT"
    );
  }

  if (
    input.marketingConsent === true &&
    input.consentAccepted !== true
  ) {
    throw new ConciergeContactError(
      "El consentimiento comercial requiere autorizacion expresa.",
      "INVALID_CONTACT"
    );
  }

  return {
    fullName,
    email,
    phone,
    country,
    preferredLanguage,
    preferredChannel,
    consentAt:
      input.consentAccepted === true ? new Date() : null,
    consentVersion:
      input.consentAccepted === true ? consentVersion : null,
    marketingConsent:
      input.marketingConsent === true,
  };
}

export async function resolveConciergeContact(
  tx: Prisma.TransactionClient,
  input: ConciergeContactInput
) {
  const normalized = normalizeConciergeContact(input);

  const identityKeys = [
    normalized.email
      ? `concierge:email:${normalized.email}`
      : null,
    normalized.phone
      ? `concierge:phone:${normalized.phone}`
      : null,
  ]
    .filter((key): key is string => key !== null)
    .sort();

  // Bloqueos transaccionales por identidad.
  // Se liberan automaticamente al terminar la transaccion.

  for (const key of identityKeys) {
    await tx.$queryRaw<Array<{ locked: boolean }>>`
      SELECT true AS locked
      FROM pg_advisory_xact_lock(
        hashtextextended(${key}, 0)
      )
    `;
  }

  const conditions: Prisma.ConciergeContactWhereInput[] = [];

  if (normalized.email) {
    conditions.push({ email: normalized.email });
  }

  if (normalized.phone) {
    conditions.push({ phone: normalized.phone });
  }

  const matches = await tx.conciergeContact.findMany({
    where: {
      OR: conditions,
    },
    take: 3,
  });

  if (matches.length > 1) {
    throw new ConciergeContactError(
      "Los datos corresponden a diferentes expedientes. Se requiere revision administrativa.",
      "IDENTITY_CONFLICT"
    );
  }

  const existing = matches[0];

  if (!existing) {
    const contact = await tx.conciergeContact.create({
      data: normalized,
    });

    return {
      contact,
      created: true,
    };
  }

  if (
    existing.email &&
    normalized.email &&
    existing.email !== normalized.email
  ) {
    throw new ConciergeContactError(
      "El correo no coincide con el expediente existente.",
      "IDENTITY_CONFLICT"
    );
  }

  if (
    existing.phone &&
    normalized.phone &&
    existing.phone !== normalized.phone
  ) {
    throw new ConciergeContactError(
      "El telefono no coincide con el expediente existente.",
      "IDENTITY_CONFLICT"
    );
  }

  // No sobrescribir informacion de identidad ni
  // consentimiento desde una nueva solicitud.

  return {
    contact: existing,
    created: false,
  };
}

export async function findOrCreateConciergeContact(
  input: ConciergeContactInput
) {
  return prisma.$transaction(
    async (tx) => resolveConciergeContact(tx, input),
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5000,
      timeout: 15000,
    }
  );
}


export class ConciergeUnverifiedIdentityError extends Error {
  constructor() {
    super("Identidad pendiente de verificacion.");
    this.name = "ConciergeUnverifiedIdentityError";
  }
}

export async function requireNewPublicConciergeIdentity(
  tx: import("@prisma/client").Prisma.TransactionClient,
  contactId: string,
  created: boolean
): Promise<void> {
  if (!created) {
    throw new ConciergeUnverifiedIdentityError();
  }

  const contact = await tx.conciergeContact.findUnique({
    where: {
      id: contactId,
    },
    select: {
      id: true,
      consentAt: true,
      consentVersion: true,
    },
  });

  if (
    !contact ||
    !contact.consentAt ||
    !contact.consentVersion
  ) {
    throw new ConciergeUnverifiedIdentityError();
  }
}
