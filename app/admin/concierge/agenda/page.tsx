import { redirect } from "next/navigation";

import {
  requireConciergeAdmin,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergeAgenda,
} from "@/lib/concierge/agenda";

import ConciergeAgenda
  from "@/components/concierge/ConciergeAgenda";

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const actor = await requireConciergeAdmin().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/");
      }

      throw error;
    }
  );

  const agenda = await getConciergeAgenda(actor);

  return (
    <ConciergeAgenda
      agenda={agenda}
      isAdmin={true}
    />
  );
}
