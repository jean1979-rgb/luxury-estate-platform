"use client";

import {
  canTrackIntelligence,
  trackIntelligenceEvent,
} from "./tracker";

export type IntelligenceVideoAsset = {
  category: "REAL_ESTATE";
  propertyId: string;
  listingId?: never;
};

export type IntelligenceVideoInteraction =
  | "SELECT"
  | "EXPAND"
  | "PLAY";

export function trackVideoOpening(
  asset: IntelligenceVideoAsset | undefined,
  interaction: IntelligenceVideoInteraction,
  videoAvailable: boolean,
  alreadyRecorded = false
): boolean {
  if (
    !asset ||
    asset.category !== "REAL_ESTATE" ||
    typeof asset.propertyId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(asset.propertyId) ||
    asset.listingId !== undefined ||
    videoAvailable !== true ||
    alreadyRecorded ||
    !canTrackIntelligence() ||
    typeof document === "undefined" ||
    document.visibilityState !== "visible"
  ) {
    return false;
  }

  if (
    interaction !== "SELECT" &&
    interaction !== "EXPAND" &&
    interaction !== "PLAY"
  ) {
    return false;
  }

  void trackIntelligenceEvent({
    type: "VIDEO_OPENED",
    category: asset.category,
    propertyId: asset.propertyId,
  });

  return true;
}
