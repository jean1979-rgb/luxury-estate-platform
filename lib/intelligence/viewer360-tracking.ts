"use client";

import { useRef } from "react";
import type { ModuleCategory } from "@/lib/modules/config";
import { supportsIntelligence360 } from "./events";
import { canTrackIntelligence, trackIntelligenceEvent } from "./tracker";

export type Intelligence360Asset = {
  category: ModuleCategory;
  propertyId?: string;
  listingId?: string;
};

export type Intelligence360Interaction =
  "ROTATE" | "ZOOM" | "HOTSPOT" | "NAVIGATE";

type Action = "OPEN" | Intelligence360Interaction;

const validId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);

export function create360Tracker() {
  let key = "";
  let opened = false;
  let lastScene = "";
  const interactions = new Map<string, number>();

  return function capture(
    asset: Intelligence360Asset | undefined,
    action: Action,
    sceneId?: string,
    previousSceneId?: string
  ): boolean {
    if (!asset || !supportsIntelligence360(asset.category)) return false;

    const context = asset.category === "REAL_ESTATE"
      ? validId(asset.propertyId) && asset.listingId === undefined
        ? { category: asset.category, propertyId: asset.propertyId }
        : null
      : validId(asset.listingId) && asset.propertyId === undefined
        ? { category: asset.category, listingId: asset.listingId }
        : null;

    if (!context || !canTrackIntelligence() ||
        typeof document === "undefined" ||
        document.visibilityState !== "visible") return false;

    if (!["OPEN", "ROTATE", "ZOOM", "HOTSPOT", "NAVIGATE"].includes(action))
      return false;

    const sceneAction = action === "NAVIGATE" || action === "HOTSPOT";

    if (sceneAction &&
        (!validId(sceneId) || sceneId === previousSceneId)) return false;

    const nextKey = JSON.stringify(context);

    if (key !== nextKey) {
      key = nextKey;
      opened = false;
      lastScene = "";
      interactions.clear();
    }

    let captured = false;

    if (!opened) {
      opened = true;
      void trackIntelligenceEvent({
        ...context,
        type: "VIEWER360_OPENED",
      });
      captured = true;
    }

    if (action === "OPEN") return captured;

    const now = Date.now();
    const last = interactions.get(action);

    if (!sceneAction && last !== undefined && now - last < 2000)
      return captured;

    if (sceneAction && sceneId === lastScene) return captured;

    interactions.set(action, now);

    void trackIntelligenceEvent({
      ...context,
      type: "VIEWER360_ENGAGED",
      metadata: { interaction: action },
    });

    if (sceneAction && sceneId) {
      lastScene = sceneId;
      void trackIntelligenceEvent({
        ...context,
        type: "VIEWER360_SCENE_CHANGED",
        metadata: { sceneId },
      });
    }

    return true;
  };
}

export function use360Intelligence(asset?: Intelligence360Asset) {
  const tracker = useRef<ReturnType<typeof create360Tracker> | null>(null);

  return (action: Action, sceneId?: string, previousSceneId?: string) => {
    if (!tracker.current) tracker.current = create360Tracker();
    return tracker.current(asset, action, sceneId, previousSceneId);
  };
}
