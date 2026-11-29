import {
  isModuleCategory,
} from "@/lib/modules/config";

import {
  isIntelligenceEventType,
  isIntelligence360Event,
  supportsIntelligence360,
  requiresIntelligenceAsset,
  isServerOnlyIntelligenceEvent,
  type IntelligenceEventInput,
  type IntelligenceEventType,
  type IntelligenceMetadataValue,
} from "./events";

export class IntelligenceEventError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IntelligenceEventError";
  }
}

const EVENT_FIELDS = new Set([
  "eventId",
  "type",
  "category",
  "propertyId",
  "listingId",
  "metadata",
]);

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type MetadataRule = (value: unknown) => boolean;

function integer(min: number, max: number): MetadataRule {
  return value =>
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max;
}

function identifier(value: unknown): boolean {
  return typeof value === "string" &&
    ID_PATTERN.test(value);
}

function oneOf(values: readonly string[]): MetadataRule {
  return value =>
    typeof value === "string" &&
    values.includes(value);
}

const METADATA_RULES: Record<
  IntelligenceEventType,
  Record<string, MetadataRule>
> = {
  PAGE_VIEWED: {
    pageKind: oneOf([
      "HOME",
      "CATEGORY",
      "ASSET",
      "DESTINATION",
      "PARTNER",
      "EXPERIENCE",
    ]),
  },
  CATEGORY_VIEWED: {},
  ASSET_VIEWED: {},
  SEARCH_PERFORMED: {
    resultCount: integer(0, 100000),
  },
  FILTER_APPLIED: {
    filterKind: oneOf([
      "PRICE",
      "LOCATION",
      "TYPE",
      "SIZE",
      "FEATURES",
      "BRAND",
      "YEAR",
      "OTHER",
    ]),
    resultCount: integer(0, 100000),
  },
  PHOTO_GALLERY_OPENED: {},
  PHOTO_VIEWED: {
    photoIndex: integer(0, 999),
  },
  VIDEO_OPENED: {},
  VIEWER360_OPENED: {},
  VIEWER360_SCENE_CHANGED: {
    sceneId: identifier,
  },
  VIEWER360_ENGAGED: {
    interaction: oneOf([
      "ROTATE",
      "ZOOM",
      "HOTSPOT",
      "NAVIGATE",
    ]),
  },
  ASSET_FAVORITED: {},
  SHARED_ASSET_OPENED: {},
  INFORMATION_REQUESTED: {},
  ENGAGEMENT_RECORDED: {
    activeSeconds: integer(1, 30),
    surface: oneOf([
      "PAGE",
      "GALLERY",
      "VIDEO",
      "VIEWER360",
    ]),
  },
};

const REQUIRED_METADATA: Partial<
  Record<IntelligenceEventType, readonly string[]>
> = {
  PAGE_VIEWED: ["pageKind"],
  PHOTO_VIEWED: ["photoIndex"],
  VIEWER360_SCENE_CHANGED: ["sceneId"],
  VIEWER360_ENGAGED: ["interaction"],
  FILTER_APPLIED: ["filterKind"],
  ENGAGEMENT_RECORDED: ["activeSeconds", "surface"],
};

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value);
}

function invalid(message: string): never {
  throw new IntelligenceEventError(message);
}

export function validateIntelligenceEvent(
  input: unknown,
  source: "CLIENT" | "SERVER" = "CLIENT"
): IntelligenceEventInput {
  if (!isRecord(input)) {
    invalid("INVALID_EVENT");
  }

  for (const key of Object.keys(input)) {
    if (!EVENT_FIELDS.has(key)) {
      invalid("UNKNOWN_EVENT_FIELD");
    }
  }

  const { eventId, type, category, propertyId, listingId } = input;

  if (
    typeof eventId !== "string" ||
    !UUID_PATTERN.test(eventId)
  ) {
    invalid("INVALID_EVENT_ID");
  }

  if (!isIntelligenceEventType(type)) {
    invalid("INVALID_EVENT_TYPE");
  }

  if (
    source === "CLIENT" &&
    isServerOnlyIntelligenceEvent(type)
  ) {
    invalid("SERVER_ONLY_EVENT");
  }

  if (
    category !== undefined &&
    (
      typeof category !== "string" ||
      !isModuleCategory(category)
    )
  ) {
    invalid("INVALID_CATEGORY");
  }

  if (
    propertyId !== undefined &&
    (
      typeof propertyId !== "string" ||
      !identifier(propertyId)
    )
  ) {
    invalid("INVALID_PROPERTY_ID");
  }

  if (
    listingId !== undefined &&
    (
      typeof listingId !== "string" ||
      !identifier(listingId)
    )
  ) {
    invalid("INVALID_LISTING_ID");
  }

  if (propertyId && listingId) {
    invalid("MULTIPLE_ASSETS");
  }

  if (propertyId && category !== "REAL_ESTATE") {
    invalid("INVALID_PROPERTY_CATEGORY");
  }

  if (
    listingId &&
    (!category || category === "REAL_ESTATE")
  ) {
    invalid("INVALID_LISTING_CATEGORY");
  }

  if (
    requiresIntelligenceAsset(type) &&
    (!category || (!propertyId && !listingId))
  ) {
    invalid("ASSET_REQUIRED");
  }

  if (
    type === "CATEGORY_VIEWED" ||
    type === "SEARCH_PERFORMED" ||
    type === "FILTER_APPLIED"
  ) {
    if (!category || propertyId || listingId) {
      invalid("INVALID_CATEGORY_EVENT");
    }
  }

  if (
    isIntelligence360Event(type) &&
    (!category || !supportsIntelligence360(category))
  ) {
    invalid("UNSUPPORTED_360_CATEGORY");
  }

  const metadata: Record<
    string,
    IntelligenceMetadataValue
  > = {};

  if (input.metadata !== undefined) {
    if (!isRecord(input.metadata)) {
      invalid("INVALID_METADATA");
    }

    const rules = METADATA_RULES[type];

    for (const [key, value] of Object.entries(input.metadata)) {
      if (
        !Object.prototype.hasOwnProperty.call(rules, key) ||
        !rules[key](value)
      ) {
        invalid("INVALID_METADATA_FIELD");
      }

      metadata[key] = value as IntelligenceMetadataValue;
    }
  }

  for (const key of REQUIRED_METADATA[type] ?? []) {
    if (!Object.prototype.hasOwnProperty.call(metadata, key)) {
      invalid("REQUIRED_METADATA_MISSING");
    }
  }

  if (type === "PAGE_VIEWED") {
    const pageKind = metadata?.pageKind;
    const hasAsset = Boolean(propertyId || listingId);

    if (pageKind === "ASSET") {
      if (!category || !hasAsset) {
        invalid("INVALID_PAGE_CONTEXT");
      }
    } else if (pageKind === "CATEGORY") {
      if (!category || hasAsset) {
        invalid("INVALID_PAGE_CONTEXT");
      }
    } else {
      if (hasAsset) {
        invalid("INVALID_PAGE_CONTEXT");
      }

      if (pageKind === "HOME" && category) {
        invalid("INVALID_PAGE_CONTEXT");
      }
    }
  }

  if (type === "ENGAGEMENT_RECORDED") {
    if (
      metadata.surface !== "PAGE" &&
      (!category || (!propertyId && !listingId))
    ) {
      invalid("ENGAGEMENT_ASSET_REQUIRED");
    }

    if (
      metadata.surface === "VIEWER360" &&
      (!category || !supportsIntelligence360(category))
    ) {
      invalid("UNSUPPORTED_360_CATEGORY");
    }
  }

  return {
    eventId: eventId.toLowerCase(),
    type,
    ...(category !== undefined ? { category } : {}),
    ...(propertyId !== undefined ? { propertyId } : {}),
    ...(listingId !== undefined ? { listingId } : {}),
    ...(Object.keys(metadata).length ? { metadata } : {}),
  };
}
