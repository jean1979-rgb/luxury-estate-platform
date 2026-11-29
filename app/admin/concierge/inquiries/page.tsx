import { redirect } from "next/navigation";

import ConciergeInquiryList
  from "@/components/concierge/ConciergeInquiryList";

import {
  requireConciergeAdmin,
  ConciergeAccessError,
} from "@/lib/concierge/access";

export const dynamic = "force-dynamic";

export default async function AdminConciergeInquiriesPage() {
  const actor = await requireConciergeAdmin().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/");
      }

      throw error;
    }
  );

  return (
    <ConciergeInquiryList
      isAdmin={true}
      authorizedCategories={actor.authorizedCategories}
    />
  );
}
