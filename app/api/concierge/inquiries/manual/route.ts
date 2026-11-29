import {
  requireConciergeAdmin,
} from "@/lib/concierge/access";

import {
  activityReply,
  activityError,
  requireActivityOrigin,
  readActivityInput,
} from "@/lib/concierge/activity-http";

import {
  createConciergeInquiry,
  ConciergeInquiryError,
} from "@/lib/concierge/inquiries";

import {
  ConciergeContactError,
} from "@/lib/concierge/contacts";

import {
  isConciergeCategory,
  isInquirySource,
  isInquiryIntent,
  isConciergePriority,
  type ConciergeAssetReference,
} from "@/lib/concierge/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function invalid(message: string) {
  return activityReply(
    { ok: false, message },
    400
  );
}

export async function POST(request: Request) {
  try {
    requireActivityOrigin(request);
    await requireConciergeAdmin();

    const body = await readActivityInput(request);

    const {
      category,
      assetId,
      fullName,
      email,
      phone,
      message,
      assignedUserId,
    } = body;

    if (
      assignedUserId !== undefined &&
      assignedUserId !== null &&
      (
        typeof assignedUserId !== "string" ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(assignedUserId)
      )
    ) {
      return invalid("Responsable comercial invalido.");
    }

    const source = body.source ?? "MANUAL";
    const intent = body.intent ?? "INFORMATION";
    const priority = body.priority ?? "NORMAL";

    if (
      !isConciergeCategory(category) ||
      typeof assetId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(assetId)
    ) {
      return invalid("Selecciona un activo valido.");
    }

    if (
      !isInquirySource(source) ||
      source === "WEBSITE" ||
      !isInquiryIntent(intent) ||
      !isConciergePriority(priority)
    ) {
      return invalid("Configuracion comercial invalida.");
    }

    if (
      typeof fullName !== "string" ||
      (email != null && typeof email !== "string") ||
      (phone != null && typeof phone !== "string") ||
      (message != null && typeof message !== "string")
    ) {
      return invalid("Datos de contacto invalidos.");
    }

    const asset: ConciergeAssetReference =
      category === "REAL_ESTATE"
        ? { category, propertyId: assetId }
        : { category, listingId: assetId };

    const result = await createConciergeInquiry({
      contact: {
        fullName,
        email: typeof email === "string"
          ? email.trim() || undefined
          : undefined,
        phone: typeof phone === "string"
          ? phone.trim() || undefined
          : undefined,
        consentAccepted: false,
        marketingConsent: false,
      },
      asset,
      source,
      intent,
      priority,
      message: typeof message === "string"
        ? message
        : null,
    }, {
      assignedUserId:
        typeof assignedUserId === "string"
          ? assignedUserId
          : assignedUserId === null
            ? null
            : undefined,
    });

    return activityReply(
      {
        ok: true,
        inquiryId: result.inquiry.id,
        contactCreated: result.contactCreated,
      },
      201
    );
  } catch (error) {
    if (error instanceof ConciergeInquiryError) {
      return activityReply(
        { ok: false, message: error.message },
        error.code === "ASSET_NOT_FOUND" ? 404 : 400
      );
    }

    if (error instanceof ConciergeContactError) {
      return activityReply(
        { ok: false, message: error.message },
        error.code === "IDENTITY_CONFLICT" ||
        error.code === "CONCURRENT_UPDATE"
          ? 409
          : 400
      );
    }

    return activityError(error);
  }
}
