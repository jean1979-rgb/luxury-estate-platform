import type { ModuleCategory } from "@/lib/modules/config";

export const INTELLIGENCE_EVENTS = {
  PAGE_VIEWED: "PAGE_VIEWED",
  CATEGORY_VIEWED: "CATEGORY_VIEWED",
  ASSET_VIEWED: "ASSET_VIEWED",
  SEARCH_PERFORMED: "SEARCH_PERFORMED",
  FILTER_APPLIED: "FILTER_APPLIED",
  PHOTO_GALLERY_OPENED: "PHOTO_GALLERY_OPENED",
  PHOTO_VIEWED: "PHOTO_VIEWED",
  VIDEO_OPENED: "VIDEO_OPENED",
  VIEWER360_OPENED: "VIEWER360_OPENED",
  VIEWER360_SCENE_CHANGED: "VIEWER360_SCENE_CHANGED",
  VIEWER360_ENGAGED: "VIEWER360_ENGAGED",
  ASSET_FAVORITED: "ASSET_FAVORITED",
  SHARED_ASSET_OPENED: "SHARED_ASSET_OPENED",
  INFORMATION_REQUESTED: "INFORMATION_REQUESTED",
  ENGAGEMENT_RECORDED: "ENGAGEMENT_RECORDED",
} as const;

export type IntelligenceEventType =
  (typeof INTELLIGENCE_EVENTS)[keyof typeof INTELLIGENCE_EVENTS];

export const INTELLIGENCE_EVENT_TYPES =
  Object.values(INTELLIGENCE_EVENTS);

export const INTELLIGENCE_360_CATEGORIES:
  readonly ModuleCategory[] = [
    "REAL_ESTATE",
    "YACHTS",
    "AVIATION",
    "AUTOMOBILES",
  ];

export const INTELLIGENCE_360_EVENTS:
  readonly IntelligenceEventType[] = [
    INTELLIGENCE_EVENTS.VIEWER360_OPENED,
    INTELLIGENCE_EVENTS.VIEWER360_SCENE_CHANGED,
    INTELLIGENCE_EVENTS.VIEWER360_ENGAGED,
  ];

export const INTELLIGENCE_ASSET_EVENTS:
  readonly IntelligenceEventType[] = [
    INTELLIGENCE_EVENTS.ASSET_VIEWED,
    INTELLIGENCE_EVENTS.PHOTO_GALLERY_OPENED,
    INTELLIGENCE_EVENTS.PHOTO_VIEWED,
    INTELLIGENCE_EVENTS.VIDEO_OPENED,
    INTELLIGENCE_EVENTS.VIEWER360_OPENED,
    INTELLIGENCE_EVENTS.VIEWER360_SCENE_CHANGED,
    INTELLIGENCE_EVENTS.VIEWER360_ENGAGED,
    INTELLIGENCE_EVENTS.ASSET_FAVORITED,
    INTELLIGENCE_EVENTS.SHARED_ASSET_OPENED,
    INTELLIGENCE_EVENTS.INFORMATION_REQUESTED,
  ];

export const INTELLIGENCE_SERVER_ONLY_EVENTS:
  readonly IntelligenceEventType[] = [
    INTELLIGENCE_EVENTS.INFORMATION_REQUESTED,
    INTELLIGENCE_EVENTS.ASSET_FAVORITED,
  ];

export type IntelligenceMetadataValue =
  string | number | boolean | null;

export type IntelligenceEventInput = {
  eventId: string;
  type: IntelligenceEventType;
  category?: ModuleCategory;
  propertyId?: string;
  listingId?: string;
  metadata?: Record<string, IntelligenceMetadataValue>;
};

export function isIntelligenceEventType(
  value: unknown
): value is IntelligenceEventType {
  return (
    typeof value === "string" &&
    INTELLIGENCE_EVENT_TYPES.some(type => type === value)
  );
}

export function supportsIntelligence360(
  category: ModuleCategory
): boolean {
  return INTELLIGENCE_360_CATEGORIES.includes(category);
}

export function isIntelligence360Event(
  type: IntelligenceEventType
): boolean {
  return INTELLIGENCE_360_EVENTS.includes(type);
}

export function requiresIntelligenceAsset(
  type: IntelligenceEventType
): boolean {
  return INTELLIGENCE_ASSET_EVENTS.includes(type);
}

export function isServerOnlyIntelligenceEvent(
  type: IntelligenceEventType
): boolean {
  return INTELLIGENCE_SERVER_ONLY_EVENTS.includes(type);
}
