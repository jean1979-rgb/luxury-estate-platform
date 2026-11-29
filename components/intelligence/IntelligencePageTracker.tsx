"use client";

import { startEngagementController } from "@/lib/intelligence/engagement-controller";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { ModuleCategory } from "@/lib/modules/config";
import {
  classifyIntelligencePath,
  type IntelligencePageKind,
} from "@/lib/intelligence/navigation";
import {
  canTrackIntelligence,
  subscribeIntelligenceTracking,
  trackIntelligenceEvent,
  type IntelligenceTrackInput,
} from "@/lib/intelligence/tracker";

type Props = {
  pageKind?: IntelligencePageKind;
  category?: ModuleCategory;
  propertyId?: string;
  listingId?: string;
};

type VisitState = {
  key: string;
  attempted: Set<string>;
};

const PRIVATE_SECTIONS = new Set([
  "admin",
  "broker",
  "api",
  "login",
  "register",
  "auth",
]);

function serverSnapshot(): boolean {
  return false;
}

export default function IntelligencePageTracker({
  pageKind,
  category,
  propertyId,
  listingId,
}: Props) {
  const pathname = usePathname();

  const authorized = useSyncExternalStore(
    subscribeIntelligenceTracking,
    canTrackIntelligence,
    serverSnapshot
  );

  const visit = useRef<VisitState | null>(null);

  useEffect(() => {
    if (!pathname) return;

    const classified = classifyIntelligencePath(pathname);

    const context = pageKind
      ? { pageKind, category }
      : classified;

    const key = JSON.stringify([
      pathname,
      context?.pageKind,
      context?.category,
      propertyId,
      listingId,
    ]);

    if (visit.current?.key !== key) {
      visit.current = {
        key,
        attempted: new Set<string>(),
      };
    }

    if (!context || !authorized || !canTrackIntelligence()) {
      return;
    }

    if (document.visibilityState !== "visible") {
      return;
    }

    const section = pathname.split("/")[1];

    if (PRIVATE_SECTIONS.has(section)) {
      return;
    }

    if (pageKind && classified) {
      if (
        classified.pageKind !== pageKind ||
        classified.category !== category
      ) {
        return;
      }
    }

    if (!classified) {
      if (
        pageKind !== "DESTINATION" ||
        !section ||
        pathname.split("/").filter(Boolean).length !== 1
      ) {
        return;
      }
    }

    if (context.pageKind === "ASSET") {
      if (!pageKind || !context.category) return;
      if (Boolean(propertyId) === Boolean(listingId)) return;

      if (
        context.category === "REAL_ESTATE"
          ? !propertyId
          : !listingId
      ) {
        return;
      }
    } else if (propertyId || listingId) {
      return;
    }

    if (
      context.pageKind === "CATEGORY" &&
      !context.category
    ) {
      return;
    }

    const base = {
      ...(context.category
        ? { category: context.category }
        : {}),
      ...(propertyId ? { propertyId } : {}),
      ...(listingId ? { listingId } : {}),
    };

    const events: IntelligenceTrackInput[] = [
      {
        ...base,
        type: "PAGE_VIEWED",
        metadata: {
          pageKind: context.pageKind,
        },
      },
    ];

    if (context.pageKind === "CATEGORY") {
      events.push({
        ...base,
        type: "CATEGORY_VIEWED",
      });
    }

    if (context.pageKind === "ASSET") {
      events.push({
        ...base,
        type: "ASSET_VIEWED",
      });
    }

    const current = visit.current;

    for (const event of events) {
      if (current.attempted.has(event.type)) continue;

      current.attempted.add(event.type);

      void trackIntelligenceEvent(event);
    }
  }, [
    pathname,
    authorized,
    pageKind,
    category,
    propertyId,
    listingId,
  ]);

  useEffect(() => {
    if (!pathname) return;
    const classified = classifyIntelligencePath(pathname);
    const context = pageKind ? { pageKind, category } : classified;

    if (!context) return;

    const section = pathname.split("/").filter(Boolean)[0];

    if (section && ["admin", "broker", "api", "login", "register", "auth"].includes(section))
      return;

    if (classified && pageKind &&
        (classified.pageKind !== pageKind ||
         classified.category !== category)) return;

    if (!classified &&
        (pageKind !== "DESTINATION" ||
         pathname.split("/").filter(Boolean).length !== 1)) return;

    if (context.pageKind === "ASSET") {
      if (!pageKind || !category) return;

      if (category === "REAL_ESTATE") {
        if (!propertyId || listingId) return;
      } else {
        if (!listingId || propertyId) return;
      }
    } else if (propertyId || listingId) {
      return;
    }

    return startEngagementController({
      ...(context.category ? { category: context.category } : {}),
      ...(propertyId ? { propertyId } : {}),
      ...(listingId ? { listingId } : {}),
    });
  }, [pathname, pageKind, category, propertyId, listingId]);

  return null;
}
