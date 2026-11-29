import "server-only";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { INTELLIGENCE_COOKIE_NAME } from "./identity";
import { recordIntelligenceEvent } from "./event-service";
import { isModuleCategory } from "@/lib/modules/config";

type InquiryReference = {
  category: string;
  propertyId?: string | null;
  listingId?: string | null;
};

export async function trackCreatedConciergeInquiry(
  inquiry: InquiryReference
): Promise<void> {
  if (process.env.INTELLIGENCE_ENABLED !== "true") return;

  if (!isModuleCategory(inquiry.category)) return;

  const isProperty = inquiry.category === "REAL_ESTATE";

  if (isProperty) {
    if (!inquiry.propertyId || inquiry.listingId) return;
  } else {
    if (!inquiry.listingId || inquiry.propertyId) return;
  }

  try {
    const store = await cookies();
    const cookie = store.get(INTELLIGENCE_COOKIE_NAME)?.value;

    if (!cookie) return;

    await recordIntelligenceEvent(
      cookie,
      {
        eventId: randomUUID(),
        type: "INFORMATION_REQUESTED",
        category: inquiry.category,
        ...(isProperty
          ? { propertyId: inquiry.propertyId }
          : { listingId: inquiry.listingId }),
      },
      "SERVER"
    );
  } catch {
    console.warn("CONCIERGE_INTELLIGENCE_TRACKING_FAILED");
  }
}
