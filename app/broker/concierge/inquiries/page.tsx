import { redirect } from "next/navigation";

import ConciergeInquiryList
  from "@/components/concierge/ConciergeInquiryList";

import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

export const dynamic = "force-dynamic";

export default async function BrokerConciergeInquiriesPage() {
  const actor = await requireConciergeActor().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/broker/login");
      }

      throw error;
    }
  );

  if (actor.role === "ADMIN") {
    redirect("/admin/concierge/inquiries");
  }

  return (
    <ConciergeInquiryList
      isAdmin={false}
      authorizedCategories={actor.authorizedCategories}
    />
  );
}
