import type { ModuleCategory } from "@/lib/modules/config";

export type IntelligencePageKind =
  | "HOME"
  | "CATEGORY"
  | "ASSET"
  | "DESTINATION"
  | "PARTNER"
  | "EXPERIENCE";

export type IntelligencePageContext = {
  pageKind: IntelligencePageKind;
  category?: ModuleCategory;
};

const CATEGORY_ROUTES: Readonly<
  Record<string, ModuleCategory>
> = Object.freeze({
  "real-estate": "REAL_ESTATE",
  yachts: "YACHTS",
  aviation: "AVIATION",
  automobiles: "AUTOMOBILES",
  motorcycles: "MOTORCYCLES",
  watches: "WATCHES",
  "art-antiques": "ART_ANTIQUES",
});

export function classifyIntelligencePath(
  pathname: string
): IntelligencePageContext | null {
  if (
    !pathname.startsWith("/") ||
    pathname.includes("?") ||
    pathname.includes("#") ||
    pathname.includes("//")
  ) {
    return null;
  }

  if (pathname === "/") {
    return { pageKind: "HOME" };
  }

  const segments = pathname
    .replace(/\/$/, "")
    .split("/")
    .slice(1);

  const [section, detail] = segments;

  if (
    Object.prototype.hasOwnProperty.call(
      CATEGORY_ROUTES,
      section
    )
  ) {
    const category = CATEGORY_ROUTES[section];

    if (segments.length === 1) {
      return {
        pageKind: "CATEGORY",
        category,
      };
    }

    if (
      segments.length === 2 &&
      detail &&
      category !== "REAL_ESTATE"
    ) {
      return {
        pageKind: "ASSET",
        category,
      };
    }

    return null;
  }

  if (
    section === "properties" &&
    segments.length === 2 &&
    detail
  ) {
    return {
      pageKind: "ASSET",
      category: "REAL_ESTATE",
    };
  }

  if (
    pathname === "/acapulco" ||
    pathname === "/acapulco/" ||
    pathname === "/acapulco/rentals" ||
    pathname === "/acapulco/rentals/" ||
    pathname === "/acapulco/tres-vidas" ||
    pathname === "/acapulco/tres-vidas/"
  ) {
    return {
      pageKind: "DESTINATION",
      category: "REAL_ESTATE",
    };
  }

  if (
    section === "casa-de-playa" &&
    segments.length === 1
  ) {
    return {
      pageKind: "PARTNER",
      category: "REAL_ESTATE",
    };
  }

  if (
    section === "partners" &&
    segments.length === 2 &&
    detail
  ) {
    return { pageKind: "PARTNER" };
  }

  if (
    section === "experiences" &&
    segments.length === 2 &&
    detail
  ) {
    return { pageKind: "EXPERIENCE" };
  }

  return null;
}
