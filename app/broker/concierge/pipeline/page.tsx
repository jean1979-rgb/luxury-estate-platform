import { redirect } from "next/navigation";

import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergePipeline,
} from "@/lib/concierge/opportunities";

import ConciergePipeline
  from "@/components/concierge/ConciergePipeline";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const actor = await requireConciergeActor().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/broker/login");
      }

      throw error;
    }
  );

  if (actor.role === "ADMIN") {
    redirect("/admin/concierge/pipeline");
  }

  const pipeline =
    await getConciergePipeline(actor);

  return (
    <ConciergePipeline
      pipeline={pipeline}
      isAdmin={false}
    />
  );
}
