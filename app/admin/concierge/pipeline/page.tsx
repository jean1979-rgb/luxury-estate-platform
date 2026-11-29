import { redirect } from "next/navigation";

import {
  requireConciergeAdmin,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergePipeline,
} from "@/lib/concierge/opportunities";

import ConciergePipeline
  from "@/components/concierge/ConciergePipeline";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const actor = await requireConciergeAdmin().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/");
      }

      throw error;
    }
  );

  const pipeline =
    await getConciergePipeline(actor);

  return (
    <ConciergePipeline
      pipeline={pipeline}
      isAdmin={true}
    />
  );
}
