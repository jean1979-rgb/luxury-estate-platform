"use client";

import type { ModuleCategory } from "@/lib/modules/config";
import {
  createEngagementClock,
  type EngagementSurface,
} from "./engagement-clock";
import {
  canTrackIntelligence,
  subscribeIntelligenceTracking,
  trackIntelligenceEvent,
} from "./tracker";
import { supportsIntelligence360 } from "./events";

export type EngagementAsset = {
  category?: ModuleCategory;
  propertyId?: string;
  listingId?: string;
};

let activeController: (() => void) | null = null;

export function startEngagementController(asset: EngagementAsset) {
  if (typeof window === "undefined") return () => {};

  activeController?.();

  let stopped = false;
  const now = () => performance.now();

  const hasAsset = Boolean(
    asset.category === "REAL_ESTATE"
      ? asset.propertyId && !asset.listingId
      : asset.category && asset.listingId && !asset.propertyId
  );

  const clock = createEngagementClock((sample) => {
    if (stopped || !canTrackIntelligence() ||
        document.visibilityState !== "visible") return;

    const surface = sample.surface !== "PAGE" && !hasAsset
      ? "PAGE"
      : sample.surface;

    void trackIntelligenceEvent({
      type: "ENGAGEMENT_RECORDED",
      ...asset,
      metadata: {
        surface,
        activeSeconds: sample.activeSeconds,
      },
    });
  });

  function syncConsent() {
    clock.setEnabled(canTrackIntelligence(), now());
  }

  function syncVisibility() {
    clock.setVisible(document.visibilityState === "visible", now());
  }

  function activity(event: Event) {
    if (!event.isTrusted || !canTrackIntelligence() ||
        document.visibilityState !== "visible") return;

    const target = event.target;

    let surface: EngagementSurface = "PAGE";

    if (hasAsset && target instanceof Element) {
      const marker = target.closest("[data-pem-engagement]");
      const value = marker?.getAttribute("data-pem-engagement");

      if (value === "GALLERY" || value === "VIDEO") {
        surface = value;
      }

      if (value === "VIEWER360" && asset.category &&
          supportsIntelligence360(asset.category)) {
        surface = "VIEWER360";
      }
    }

    const time = now();
    clock.setSurface(surface, time);
    clock.activity(time);
  }

  function pageHide() {
    clock.setVisible(false, now());
  }

  const activityEvents = [
    "pointerdown", "keydown", "wheel", "touchstart",
  ];

  for (const name of activityEvents) {
    document.addEventListener(name, activity, {
      capture: true,
      passive: true,
    });
  }

  document.addEventListener("visibilitychange", syncVisibility);
  window.addEventListener("pagehide", pageHide);
  window.addEventListener("pageshow", syncVisibility);

  const unsubscribe = subscribeIntelligenceTracking(syncConsent);

  syncConsent();
  syncVisibility();

  const interval = window.setInterval(() => {
    syncConsent();
    syncVisibility();
    clock.tick(now());
  }, 1000);

  function stop() {
    if (stopped) return;

    stopped = true;
    clock.reset();

    window.clearInterval(interval);
    unsubscribe();

    for (const name of activityEvents) {
      document.removeEventListener(name, activity, true);
    }

    document.removeEventListener("visibilitychange", syncVisibility);
    window.removeEventListener("pagehide", pageHide);
    window.removeEventListener("pageshow", syncVisibility);

    if (activeController === stop) activeController = null;
  }

  activeController = stop;
  return stop;
}
