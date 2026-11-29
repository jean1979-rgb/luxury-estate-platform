import { redirect } from "next/navigation";

import ConciergeDashboard
  from "@/components/concierge/ConciergeDashboard";

import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergeDashboard,
} from "@/lib/concierge/dashboard";

export const dynamic = "force-dynamic";

export default async function BrokerConciergePage() {
  const actor = await requireConciergeActor().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/broker/login");
      }

      throw error;
    }
  );

  if (actor.role === "ADMIN") {
    redirect("/admin/concierge");
  }

  const dashboard =
    await getConciergeDashboard(actor);

  return (
    <ConciergeDashboard
      dashboard={dashboard}
      isAdmin={false}
    />
  );
}
