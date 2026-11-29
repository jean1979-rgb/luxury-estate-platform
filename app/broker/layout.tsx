import type { ReactNode } from "react";

import BrokerShell from "@/components/broker/BrokerShell";

import {
  getBrokerContext,
} from "@/lib/modules/broker-context";

export const dynamic = "force-dynamic";

export default async function BrokerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const context = await getBrokerContext();

  const authorized =
    context?.actor.role === "BROKER"
      ? context.permissions.map(
          permission => permission.category
        )
      : [];

  return (
    <BrokerShell
      authorized={authorized}
      showNavigation={context?.actor.role === "BROKER"}
    >
      {children}
    </BrokerShell>
  );
}
