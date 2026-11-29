import { redirect } from "next/navigation";

import ConciergeManualInquiryForm
  from "@/components/concierge/ConciergeManualInquiryForm";

import {
  requireConciergeAdmin,
  ConciergeAccessError,
} from "@/lib/concierge/access";

export const dynamic = "force-dynamic";

export default async function NewConciergeInquiryPage() {
  await requireConciergeAdmin().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/");
      }

      throw error;
    }
  );

  return <ConciergeManualInquiryForm />;
}
