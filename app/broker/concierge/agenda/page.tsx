import { redirect } from "next/navigation";

import {
  requireConciergeActor,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergeAgenda,
} from "@/lib/concierge/agenda";

import ConciergeAgenda
  from "@/components/concierge/ConciergeAgenda";

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const actor = await requireConciergeActor().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/broker/login");
      }

      throw error;
    }
  );

  if (actor.role === "ADMIN") {
    redirect("/admin/concierge/agenda");
  }

  const agenda = await getConciergeAgenda(actor);

  return (
    <ConciergeAgenda
      agenda={agenda}
      isAdmin={false}
    />
  );
}
