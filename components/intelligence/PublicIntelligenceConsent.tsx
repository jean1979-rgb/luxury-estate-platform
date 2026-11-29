"use client";

import { usePathname } from "next/navigation";
import IntelligenceConsent from "./IntelligenceConsent";
import IntelligencePageTracker from "@/components/intelligence/IntelligencePageTracker";

const PUBLIC_SECTIONS = new Set([
  "real-estate",
  "properties",
  "acapulco",
  "casa-de-playa",
  "yachts",
  "aviation",
  "automobiles",
  "motorcycles",
  "watches",
  "art-antiques",
  "partners",
  "experiences",
]);

export default function PublicIntelligenceConsent() {
  const pathname = usePathname();

  if (!pathname) return null;

  const section = pathname.split("/").filter(Boolean)[0];

  const isPublic =
    pathname === "/" ||
    PUBLIC_SECTIONS.has(section);

  if (!isPublic) return null;

  return (
    <>
      <IntelligenceConsent />
      <IntelligencePageTracker />
    </>
  );
}
