import {
  LISTING_CATEGORIES,
  type ListingCategory,
} from "@/lib/listings/categories";

export const CONCIERGE_CATEGORIES = [
  "REAL_ESTATE",
  ...LISTING_CATEGORIES,
] as const;

export type ConciergeCategory =
  "REAL_ESTATE" | ListingCategory;

export const INQUIRY_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "IN_PROGRESS",
  "CONVERTED",
  "CLOSED",
] as const;

export type InquiryStatus =
  (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_STATUS_LABELS:
  Record<InquiryStatus, string> = {
    NEW: "Nueva solicitud",
    CONTACTED: "Contactado",
    QUALIFIED: "Calificado",
    IN_PROGRESS: "En seguimiento",
    CONVERTED: "Convertido",
    CLOSED: "Cerrado",
  };

export const INQUIRY_SOURCES = [
  "WEBSITE",
  "WHATSAPP",
  "EMAIL",
  "PHONE",
  "REFERRAL",
  "MANUAL",
] as const;

export type InquirySource =
  (typeof INQUIRY_SOURCES)[number];

export const INQUIRY_INTENTS = [
  "INFORMATION",
  "AVAILABILITY",
  "BROCHURE",
  "PRIVATE_VIEWING",
  "PURCHASE",
  "OTHER",
] as const;

export type InquiryIntent =
  (typeof INQUIRY_INTENTS)[number];

export const INQUIRY_INTENT_LABELS:
  Record<InquiryIntent, string> = {
    INFORMATION: "Información general",
    AVAILABILITY: "Disponibilidad",
    BROCHURE: "Brochure o documentación",
    PRIVATE_VIEWING: "Visita privada",
    PURCHASE: "Intención de compra",
    OTHER: "Otra solicitud",
  };

export const ACTIVITY_TYPES = [
  "NOTE",
  "CALL",
  "WHATSAPP",
  "EMAIL",
  "MEETING",
  "FOLLOW_UP",
  "STATUS_CHANGE",
  "ASSIGNMENT",
] as const;

export type ActivityType =
  (typeof ACTIVITY_TYPES)[number];

export const OPPORTUNITY_STAGES = [
  "QUALIFICATION",
  "PRESENTATION",
  "NEGOTIATION",
  "DUE_DILIGENCE",
  "CLOSING",
  "WON",
  "LOST",
] as const;

export type OpportunityStage =
  (typeof OPPORTUNITY_STAGES)[number];

export const OPPORTUNITY_STAGE_LABELS:
  Record<OpportunityStage, string> = {
    QUALIFICATION: "Calificación",
    PRESENTATION: "Presentación",
    NEGOTIATION: "Negociación",
    DUE_DILIGENCE: "Revisión documental",
    CLOSING: "Proceso de cierre",
    WON: "Operación concretada",
    LOST: "Operación no concretada",
  };

export const CONCIERGE_PRIORITIES = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
] as const;

export type ConciergePriority =
  (typeof CONCIERGE_PRIORITIES)[number];

export type ConciergeAssetReference =
  | {
      category: "REAL_ESTATE";
      propertyId: string;
      listingId?: never;
    }
  | {
      category: ListingCategory;
      listingId: string;
      propertyId?: never;
    };

export function isConciergeCategory(
  value: unknown
): value is ConciergeCategory {
  return CONCIERGE_CATEGORIES.some(
    (category) => category === value
  );
}

export function isInquiryStatus(
  value: unknown
): value is InquiryStatus {
  return INQUIRY_STATUSES.some(
    (status) => status === value
  );
}

export function isInquiryIntent(
  value: unknown
): value is InquiryIntent {
  return INQUIRY_INTENTS.some(
    (intent) => intent === value
  );
}

export function isInquirySource(
  value: unknown
): value is InquirySource {
  return INQUIRY_SOURCES.some(
    (source) => source === value
  );
}

export function isOpportunityStage(
  value: unknown
): value is OpportunityStage {
  return OPPORTUNITY_STAGES.some(
    (stage) => stage === value
  );
}

export function isActivityType(
  value: unknown
): value is ActivityType {
  return ACTIVITY_TYPES.some(
    (type) => type === value
  );
}

export function isConciergePriority(
  value: unknown
): value is ConciergePriority {
  return CONCIERGE_PRIORITIES.some(
    (priority) => priority === value
  );
}
