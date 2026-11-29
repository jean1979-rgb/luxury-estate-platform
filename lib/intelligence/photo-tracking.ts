"use client";

import type { ModuleCategory } from "@/lib/modules/config";
import {
  canTrackIntelligence,
  trackIntelligenceEvent,
} from "./tracker";

export type IntelligencePhotoAsset =
  | {
      category: "REAL_ESTATE";
      propertyId: string;
      listingId?: never;
    }
  | {
      category: Exclude<ModuleCategory, "REAL_ESTATE">;
      listingId: string;
      propertyId?: never;
    };

function canCapturePhoto(
  asset: IntelligencePhotoAsset | undefined,
  photoIndex: number,
  total: number
): asset is IntelligencePhotoAsset {
  if (!asset || !canTrackIntelligence()) return false;

  if (
    typeof document === "undefined" ||
    document.visibilityState !== "visible"
  ) {
    return false;
  }

  if (!Number.isInteger(total) || total <= 0) return false;

  if (
    !Number.isInteger(photoIndex) ||
    photoIndex < 0 ||
    photoIndex >= total ||
    photoIndex > 999
  ) {
    return false;
  }

  if (asset.category === "REAL_ESTATE") {
    return Boolean(asset.propertyId) && !asset.listingId;
  }

  return Boolean(asset.listingId) && !asset.propertyId;
}

function assetContext(asset: IntelligencePhotoAsset) {
  return asset.category === "REAL_ESTATE"
    ? {
        category: asset.category,
        propertyId: asset.propertyId,
      }
    : {
        category: asset.category,
        listingId: asset.listingId,
      };
}

export function trackPhotoSelection(
  asset: IntelligencePhotoAsset | undefined,
  previousIndex: number,
  nextIndex: number,
  total: number
): void {
  if (previousIndex === nextIndex) return;

  if (!canCapturePhoto(asset, nextIndex, total)) {
    return;
  }

  void trackIntelligenceEvent({
    ...assetContext(asset),
    type: "PHOTO_VIEWED",
    metadata: {
      photoIndex: nextIndex,
    },
  });
}

export function trackPhotoGalleryOpening(
  asset: IntelligencePhotoAsset | undefined,
  photoIndex: number,
  total: number,
  alreadyOpen: boolean
): void {
  if (alreadyOpen) return;

  if (!canCapturePhoto(asset, photoIndex, total)) {
    return;
  }

  const context = assetContext(asset);

  void trackIntelligenceEvent({
    ...context,
    type: "PHOTO_GALLERY_OPENED",
  });

  void trackIntelligenceEvent({
    ...context,
    type: "PHOTO_VIEWED",
    metadata: {
      photoIndex,
    },
  });
}
