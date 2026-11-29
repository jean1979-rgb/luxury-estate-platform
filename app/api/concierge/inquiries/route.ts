import { cookies } from "next/headers";
import { issueConciergeIdentityChallenge } from "@/lib/intelligence/identity-link-service";
import { LINK_CONSENT_VERSION } from "@/lib/intelligence/identity-challenge";
import { trackCreatedConciergeInquiry } from "@/lib/intelligence/concierge-tracking";
import { ConciergeUnverifiedIdentityError } from "@/lib/concierge/contacts";
import { ConciergeIntakeLimitError } from "@/lib/concierge/inquiries";
import { NextResponse } from "next/server";

import {
  isConciergeCategory,
  isInquiryIntent,
  type ConciergeAssetReference,
} from "@/lib/concierge/config";

import {
  ConciergeContactError,
  type ConciergeContactInput,
} from "@/lib/concierge/contacts";

import {
  createConciergeInquiry,
  ConciergeInquiryError,
} from "@/lib/concierge/inquiries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

function response(
  body: Record<string, unknown>,
  status: number
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function optionalString(
  value: unknown
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error("INVALID_INPUT");
  }

  return value;
}

async function readLimitedBody(
  request: Request
): Promise<unknown> {
  const declaredLength =
    request.headers.get("content-length");

  if (
    declaredLength &&
    Number(declaredLength) > MAX_BODY_BYTES
  ) {
    throw new Error("BODY_TOO_LARGE");
  }

  if (!request.body) {
    throw new Error("INVALID_INPUT");
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();

  let size = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }

      text += decoder.decode(value, {
        stream: true,
      });
    }

    text += decoder.decode();

    return JSON.parse(text);

  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  // Mantener cerrada la captacion publica hasta
  // completar controles de abuso y pruebas.

  if (
    process.env.CONCIERGE_PUBLIC_INTAKE_ENABLED
      !== "true"
  ) {
    return response(
      {
        ok: false,
        message:
          "La captacion comercial no esta habilitada.",
      },
      503
    );
  }

  const contentType =
    request.headers.get("content-type") || "";

  if (
    contentType.split(";")[0].trim().toLowerCase()
      !== "application/json"
  ) {
    return response(
      {
        ok: false,
        message: "Formato de solicitud no permitido.",
      },
      415
    );
  }

  const origin = request.headers.get("origin");

  const allowedOrigins = new Set([
    "https://privateestatesmexico.com",
    "https://www.privateestatesmexico.com",
  ]);

  if (process.env.NODE_ENV === "development") {
    allowedOrigins.add("http://localhost:3000");
    allowedOrigins.add("http://127.0.0.1:3000");
  }

  if (!origin || !allowedOrigins.has(origin)) {
    return response(
      {
        ok: false,
        message: "Origen no permitido.",
      },
      403
    );
  }

  try {
    const body = await readLimitedBody(request);

    if (
      !isRecord(body) ||
      !isRecord(body.contact) ||
      !isRecord(body.asset)
    ) {
      throw new Error("INVALID_INPUT");
    }

    const rawContact = body.contact;
    const rawAsset = body.asset;

    // Campo honeypot para formularios automatizados.

    if (
      body.website !== undefined &&
      body.website !== ""
    ) {
      return response(
        {
          ok: true,
          message: "Solicitud recibida.",
        },
        202
      );
    }

    if (
      typeof rawContact.fullName !== "string" ||
      rawContact.consentAccepted !== true
    ) {
      return response(
        {
          ok: false,
          message:
            "Completa tus datos y acepta el aviso de privacidad.",
        },
        400
      );
    }

    const consentVersion =
      process.env.CONCIERGE_PRIVACY_VERSION;

    if (!consentVersion) {
      return response(
        {
          ok: false,
          message:
            "Servicio temporalmente no disponible.",
        },
        503
      );
    }

    if (
      rawContact.consentVersion !== consentVersion
    ) {
      return response(
        {
          ok: false,
          message:
            "Actualiza el formulario y revisa el aviso de privacidad.",
        },
        400
      );
    }

    if (
      rawContact.marketingConsent !== undefined &&
      typeof rawContact.marketingConsent !== "boolean"
    ) {
      throw new Error("INVALID_INPUT");
    }

    const contact: ConciergeContactInput = {
      fullName: rawContact.fullName,
      email: optionalString(rawContact.email),
      phone: optionalString(rawContact.phone),
      country: optionalString(rawContact.country),
      preferredLanguage:
        optionalString(rawContact.preferredLanguage),
      preferredChannel:
        optionalString(rawContact.preferredChannel),
      consentAccepted: true,
      consentVersion,
      marketingConsent:
        rawContact.marketingConsent === true,
    };

    if (!isConciergeCategory(rawAsset.category)) {
      throw new Error("INVALID_INPUT");
    }

    let asset: ConciergeAssetReference;

    if (rawAsset.category === "REAL_ESTATE") {
      if (
        typeof rawAsset.propertyId !== "string" ||
        rawAsset.listingId != null
      ) {
        throw new Error("INVALID_INPUT");
      }

      asset = {
        category: "REAL_ESTATE",
        propertyId: rawAsset.propertyId,
      };
    } else {
      if (
        typeof rawAsset.listingId !== "string" ||
        rawAsset.propertyId != null
      ) {
        throw new Error("INVALID_INPUT");
      }

      asset = {
        category: rawAsset.category,
        listingId: rawAsset.listingId,
      };
    }

    const intent = body.intent ?? "INFORMATION";

    if (!isInquiryIntent(intent)) {
      throw new Error("INVALID_INPUT");
    }

    if (
      body.identityLinkConsent !== undefined &&
      typeof body.identityLinkConsent !== "boolean"
    ) {
      throw new Error("INVALID_INPUT");
    }

    if (
      body.identityLinkConsent === true &&
      (
        body.identityLinkConsentVersion !== LINK_CONSENT_VERSION ||
        !contact.email
      )
    ) {
      throw new Error("INVALID_INPUT");
    }

    const created = await createConciergeInquiry({
      contact,
      asset,
      intent,
      source: "WEBSITE",
      priority: "NORMAL",
      message: optionalString(body.message),
    });

    await trackCreatedConciergeInquiry(asset);

    if (
      body.identityLinkConsent === true &&
      process.env.INTELLIGENCE_ENABLED === "true"
    ) {
      try {
        const visitorCookie = (await cookies())
          .get("pem_intelligence")?.value;

        if (visitorCookie) {
          await issueConciergeIdentityChallenge(
            created.inquiry.id,
            visitorCookie,
            LINK_CONSENT_VERSION
          );
        }
      } catch {
        console.warn("Concierge verification unavailable");
      }
    }

    // No devolver identificadores internos,
    // datos del cliente ni informacion sobre
    // la existencia previa de su expediente.

    return response(
      {
        ok: true,
        message:
          "Gracias. Tu solicitud ha sido recibida.",
      },
      202
    );

  } catch (error) {
    if (
      error instanceof ConciergeUnverifiedIdentityError ||
      error instanceof ConciergeIntakeLimitError
    ) {
      return Response.json(
        {
          ok: true,
          message: "Solicitud recibida.",
        },
        {
          status: 202,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "IDENTITY_CONFLICT"
    ) {
      return Response.json(
        {
          ok: true,
          message: "Solicitud recibida.",
        },
        {
          status: 202,
          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    if (
      error instanceof Error &&
      error.message === "BODY_TOO_LARGE"
    ) {
      return response(
        {
          ok: false,
          message: "Solicitud demasiado extensa.",
        },
        413
      );
    }

    if (
      error instanceof ConciergeContactError &&
      error.code === "IDENTITY_CONFLICT"
    ) {
      // No revelar si el correo o telefono
      // pertenece a un expediente existente.

      return response(
        {
          ok: false,
          message:
            "No fue posible procesar la solicitud. Utiliza el canal de atencion directa.",
        },
        400
      );
    }

    if (
      error instanceof ConciergeContactError ||
      error instanceof ConciergeInquiryError ||
      error instanceof SyntaxError ||
      (
        error instanceof Error &&
        error.message === "INVALID_INPUT"
      )
    ) {
      return response(
        {
          ok: false,
          message:
            "Revisa los datos de tu solicitud.",
        },
        400
      );
    }

    console.error(
      "Concierge intake failed:",
      error instanceof Error
        ? error.name
        : "UnknownError"
    );

    return response(
      {
        ok: false,
        message:
          "Servicio temporalmente no disponible.",
      },
      500
    );
  }
}
