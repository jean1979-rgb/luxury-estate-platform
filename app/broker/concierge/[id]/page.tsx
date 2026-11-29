import ConciergePreferencesPanel from "@/components/intelligence/ConciergePreferencesPanel";
import InventoryMatchingPanel from "@/components/intelligence/InventoryMatchingPanel";
import ConciergeIntelligencePanel from "@/components/intelligence/ConciergeIntelligencePanel";
import { redirect, notFound } from "next/navigation";

import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergeInquiryDetail,
} from "@/lib/concierge/inquiry-detail";

import ConciergeInquiryDetail
  from "@/components/concierge/ConciergeInquiryDetail";

export const dynamic = "force-dynamic";

export default async function InquiryPage({ searchParams, 
  params,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;

  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const actor = await requireConciergeActor().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/broker/login");
      }

      throw error;
    }
  );

  if (actor.role === "ADMIN") {
    redirect(`/admin/concierge/${encodeURIComponent(id)}`);
  }

  const detail =
    await getConciergeInquiryDetail(actor, id).catch(
      (error: unknown) => {
        if (
          error instanceof ConciergeAccessError &&
          error.status === 404
        ) {
          notFound();
        }

        throw error;
      }
    );

  return (
    <>
      <ConciergeInquiryDetail
      detail={detail}
      isAdmin={false}
    />
      <ConciergeIntelligencePanel inquiryId={id} />
      <ConciergePreferencesPanel
        inquiryId={id}
        basePath={"/broker/concierge/" + encodeURIComponent(id) + ""}
        status={String((await searchParams)?.preferences ?? "")}
      />
      <InventoryMatchingPanel
        inquiryId={id}
        basePath={"/broker/concierge/" + encodeURIComponent(id) + ""}
        days={30}
        filters={(await searchParams) ?? {}}
      />
    </>
  );
}
