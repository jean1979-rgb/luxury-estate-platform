import Link from "next/link";
import { redirect } from "next/navigation";

import ConciergeDashboard
  from "@/components/concierge/ConciergeDashboard";

import {
  requireConciergeAdmin,
  ConciergeAccessError,
} from "@/lib/concierge/access";

import {
  getConciergeDashboard,
} from "@/lib/concierge/dashboard";

export const dynamic = "force-dynamic";

export default async function AdminConciergePage() {
  const actor = await requireConciergeAdmin().catch(
    (error: unknown) => {
      if (error instanceof ConciergeAccessError) {
        redirect("/");
      }

      throw error;
    }
  );

  const dashboard =
    await getConciergeDashboard(actor);

  return (
    <>
      <div className="mx-auto flex max-w-7xl justify-end px-4 pt-5 sm:px-8">
        <Link
          href="/admin/concierge/new"
          className="rounded-lg bg-[#C6A66B] px-5 py-3 text-sm font-semibold text-black"
        >
          + Nueva solicitud comercial
        </Link>
      </div>

      <ConciergeDashboard
        dashboard={dashboard}
        isAdmin={true}
      />
    </>
  );
}
