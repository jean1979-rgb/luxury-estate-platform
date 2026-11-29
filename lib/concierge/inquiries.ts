import { requireNewPublicConciergeIdentity } from "@/lib/concierge/contacts";
import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

import {
  resolveEligibleConciergeAssignee,
  requireConciergeAdmin,
  validateConciergeAssignee,
} from "@/lib/concierge/access";
import { LISTING_CATEGORY_ROUTES } from "@/lib/listings/category-routes";

import {
  isConciergeCategory,
  isInquiryIntent,
  isInquirySource,
  isConciergePriority,
  type ConciergeAssetReference,
  type InquiryIntent,
  type InquirySource,
  type ConciergePriority,
} from "@/lib/concierge/config";

import {
  resolveConciergeContact,
  type ConciergeContactInput,
} from "@/lib/concierge/contacts";

export class ConciergeInquiryError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "INVALID_INQUIRY"
      | "ASSET_NOT_FOUND"
      | "ASSET_UNAVAILABLE"
  ) {
    super(message);
    this.name = "ConciergeInquiryError";
  }
}

export type ConciergeInquiryInput = {
  contact: ConciergeContactInput;
  asset: ConciergeAssetReference;
  intent?: InquiryIntent;
  source?: InquirySource;
  priority?: ConciergePriority;
  message?: string | null;
};

function validateIdentifier(
  value: unknown
): string {
  if (
    typeof value !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(value)
  ) {
    throw new ConciergeInquiryError(
      "Identificador de activo invalido.",
      "INVALID_INQUIRY"
    );
  }

  return value;
}

function normalizeMessage(
  value: unknown
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ConciergeInquiryError(
      "Mensaje invalido.",
      "INVALID_INQUIRY"
    );
  }

  const message = value.trim();

  if (message.length > 3000) {
    throw new ConciergeInquiryError(
      "El mensaje excede la longitud permitida.",
      "INVALID_INQUIRY"
    );
  }

  return message || null;
}

export function normalizeInquiryInput(
  input: ConciergeInquiryInput
) {
  if (
    !input.asset ||
    !isConciergeCategory(input.asset.category)
  ) {
    throw new ConciergeInquiryError(
      "Categoria no permitida.",
      "INVALID_INQUIRY"
    );
  }

  const intent = input.intent ?? "INFORMATION";
  const source = input.source ?? "WEBSITE";
  const priority = input.priority ?? "NORMAL";

  if (
    !isInquiryIntent(intent) ||
    !isInquirySource(source) ||
    !isConciergePriority(priority)
  ) {
    throw new ConciergeInquiryError(
      "Configuracion comercial invalida.",
      "INVALID_INQUIRY"
    );
  }

  const category = input.asset.category;

  if (
    category === "REAL_ESTATE" &&
    input.asset.listingId != null
  ) {
    throw new ConciergeInquiryError(
      "Referencia inmobiliaria incompatible.",
      "INVALID_INQUIRY"
    );
  }

  if (
    category !== "REAL_ESTATE" &&
    input.asset.propertyId != null
  ) {
    throw new ConciergeInquiryError(
      "Referencia de listing incompatible.",
      "INVALID_INQUIRY"
    );
  }

  const propertyId =
    category === "REAL_ESTATE"
      ? validateIdentifier(input.asset.propertyId)
      : null;

  const listingId =
    category !== "REAL_ESTATE"
      ? validateIdentifier(input.asset.listingId)
      : null;

  return {
    category,
    propertyId,
    listingId,
    intent,
    source,
    priority,
    message: normalizeMessage(input.message),
  };
}


async function resolveAsset(
  tx: Prisma.TransactionClient,
  asset: ReturnType<typeof normalizeInquiryInput>
) {
  if (asset.category === "REAL_ESTATE") {
    if (!asset.propertyId) {
      throw new ConciergeInquiryError(
        "Referencia inmobiliaria obligatoria.",
        "INVALID_INQUIRY"
      );
    }

    const property = await tx.brokerProperty.findUnique({
      where: {
        id: asset.propertyId,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        published: true,
        ownerBrokerId: true,
      },
    });

    if (!property) {
      throw new ConciergeInquiryError(
        "Propiedad no encontrada.",
        "ASSET_NOT_FOUND"
      );
    }

    if (!property.published) {
      throw new ConciergeInquiryError(
        "La propiedad no esta disponible publicamente.",
        "ASSET_UNAVAILABLE"
      );
    }

    const assignedUserId =
      await resolveEligibleConciergeAssignee(
        property.ownerBrokerId,
        asset.category,
        tx
      );

    return {
      assetTitle: property.title,
      assetUrl:
        "https://privateestatesmexico.com/properties/" +
        encodeURIComponent(property.slug || property.id),
      assignedUserId,
    };
  }

  if (!asset.listingId) {
    throw new ConciergeInquiryError(
      "Referencia de activo obligatoria.",
      "INVALID_INQUIRY"
    );
  }

  const listing = await tx.listing.findFirst({
    where: {
      id: asset.listingId,
      category: asset.category,
    },
    select: {
      id: true,
      title: true,
      status: true,
      ownerId: true,
    },
  });

  if (!listing) {
    throw new ConciergeInquiryError(
      "Activo no encontrado.",
      "ASSET_NOT_FOUND"
    );
  }

  if (listing.status !== "PUBLISHED") {
    throw new ConciergeInquiryError(
      "El activo no esta disponible publicamente.",
      "ASSET_UNAVAILABLE"
    );
  }

  const assignedUserId =
    await resolveEligibleConciergeAssignee(
      listing.ownerId,
      asset.category,
      tx
    );

  return {
    assetTitle: listing.title,
    assetUrl:
      "https://privateestatesmexico.com/" +
      LISTING_CATEGORY_ROUTES[asset.category] +
      "/" +
      encodeURIComponent(listing.id),
    assignedUserId,
  };
}


export class ConciergeIntakeLimitError extends Error {
  constructor() {
    super("Limite temporal de solicitudes alcanzado.");
    this.name = "ConciergeIntakeLimitError";
  }
}

async function enforceConciergeIntakeLimit(
  tx: import("@prisma/client").Prisma.TransactionClient,
  contactId: string,
  listingId: string | null,
  propertyId: string | null
) {
  const key = `concierge:intake:${contactId}`;

  await tx.$queryRaw<Array<{ locked: boolean }>>`
    SELECT true AS locked
    FROM pg_advisory_xact_lock(
      hashtextextended(${key}, 0)
    )
  `;

  const now = Date.now();

  const oneHourAgo = new Date(
    now - 60 * 60 * 1000
  );

  const oneDayAgo = new Date(
    now - 24 * 60 * 60 * 1000
  );

  const tenMinutesAgo = new Date(
    now - 10 * 60 * 1000
  );

  const [hourly, daily, repeated] =
    await Promise.all([
      tx.conciergeInquiry.count({
        where: {
          contactId,
          source: "WEBSITE",
          createdAt: {
            gte: oneHourAgo,
          },
        },
      }),

      tx.conciergeInquiry.count({
        where: {
          contactId,
          source: "WEBSITE",
          createdAt: {
            gte: oneDayAgo,
          },
        },
      }),

      tx.conciergeInquiry.count({
        where: {
          contactId,
          source: "WEBSITE",
          listingId,
          propertyId,
          createdAt: {
            gte: tenMinutesAgo,
          },
        },
      }),
    ]);

  if (
    hourly >= 5 ||
    daily >= 15 ||
    repeated >= 2
  ) {
    throw new ConciergeIntakeLimitError();
  }
}

export async function createConciergeInquiry(
  input: ConciergeInquiryInput,
  manualAssignment?: {
    assignedUserId?: string | null;
  }
) {
  const normalized = normalizeInquiryInput(input);

  if (
    manualAssignment !== undefined &&
    normalized.source === "WEBSITE"
  ) {
    throw new ConciergeInquiryError(
      "Asignacion manual no permitida.",
      "INVALID_INQUIRY"
    );
  }

  if (
    manualAssignment?.assignedUserId !== undefined &&
    manualAssignment.assignedUserId !== null
  ) {
    validateIdentifier(manualAssignment.assignedUserId);
  }

  return prisma.$transaction(
    async (tx) => {
      const manualActor =
        manualAssignment !== undefined ||
        normalized.source !== "WEBSITE"
          ? await requireConciergeAdmin(tx)
          : null;

      const asset = await resolveAsset(
        tx,
        normalized
      );

      let assignedUserId = asset.assignedUserId;

      if (
        manualActor &&
        manualAssignment?.assignedUserId !== undefined
      ) {
        assignedUserId =
          await validateConciergeAssignee(
            manualActor,
            manualAssignment.assignedUserId,
            normalized.category,
            tx
          );
      }

      const { contact, created } =
        await resolveConciergeContact(
          tx,
          input.contact
        );


      if (normalized.source === "WEBSITE") {
        await requireNewPublicConciergeIdentity(
          tx,
          contact.id,
          created
        );
      }

      if (normalized.source === "WEBSITE") {
        await enforceConciergeIntakeLimit(
          tx,
          contact.id,
          normalized.listingId ?? null,
          normalized.propertyId ?? null
        );
      }

      const inquiry =
        await tx.conciergeInquiry.create({
          data: {
            contactId: contact.id,
            category: normalized.category,
            propertyId: normalized.propertyId,
            listingId: normalized.listingId,
            assetTitle: asset.assetTitle,
            assetUrl: asset.assetUrl,
            source: normalized.source,
            intent: normalized.intent,
            priority: normalized.priority,
            status: "NEW",
            message: normalized.message,
            assignedUserId,
          },
          select: {
            id: true,
            category: true,
            status: true,
            createdAt: true,
          },
        });

      await tx.conciergeActivity.create({
        data: {
          inquiryId: inquiry.id,
          type: "NOTE",
          subject: "Solicitud comercial registrada",
          ...(manualActor
            ? { createdByUserId: manualActor.id }
            : {}),
          body:
            "Origen: " +
            normalized.source +
            " | Intencion: " +
            normalized.intent,
        },
      });

      if (manualActor) {
        await tx.conciergeActivity.create({
          data: {
            inquiryId: inquiry.id,
            type: "ASSIGNMENT",
            subject: "Asignacion comercial inicial",
            body:
              "Modalidad: " +
              (manualAssignment?.assignedUserId === undefined
                ? "AUTOMATICA"
                : manualAssignment.assignedUserId === null
                  ? "SIN_ASIGNAR"
                  : "MANUAL") +
              " | Responsable: " +
              (assignedUserId ?? "Sin asignar"),
            createdByUserId: manualActor.id,
          },
        });
      }

      return {
        inquiry,
        contactCreated: created,
      };
    },
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5000,
      timeout: 15000,
    }
  );
}
