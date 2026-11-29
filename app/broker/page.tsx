export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

import {
  getBrokerContext,
} from "@/lib/modules/broker-context";

import {
  getBrokerNavigation,
} from "@/lib/modules/navigation";

export default async function BrokerDashboard() {
  const context = await getBrokerContext();

  if (!context) {
    redirect("/broker/login");
  }

  if (context.actor.role === "ADMIN") {
    redirect("/admin");
  }

  const ownerId = context.actor.id;

  const categories = getBrokerNavigation(
    context.permissions.map(
      permission => permission.category
    )
  );

  const inventories = await Promise.all(
    categories.map(async item => {
      const permission = context.permissions.find(
        entry => entry.category === item.category
      );

      const [total, published] =
        item.category === "REAL_ESTATE"
          ? await Promise.all([
              prisma.brokerProperty.count({
                where: { ownerBrokerId: ownerId },
              }),
              prisma.brokerProperty.count({
                where: {
                  ownerBrokerId: ownerId,
                  published: true,
                },
              }),
            ])
          : await Promise.all([
              prisma.listing.count({
                where: {
                  ownerId,
                  category: item.category,
                },
              }),
              prisma.listing.count({
                where: {
                  ownerId,
                  category: item.category,
                  status: "PUBLISHED",
                },
              }),
            ]);

      return {
        ...item,
        total,
        published,
        unpublished: Math.max(0, total - published),
        canPublish: permission?.canPublish === true,
      };
    })
  );

  const metrics = [
    {
      label: "Mis activos",
      value: inventories.reduce(
        (sum, item) => sum + item.total, 0
      ),
    },
    {
      label: "Publicados",
      value: inventories.reduce(
        (sum, item) => sum + item.published, 0
      ),
    },
    {
      label: "Módulos autorizados",
      value: inventories.length,
    },
  ];

  return (
    <main className="min-h-screen bg-[#0b0c0e] text-white">
      <div className="mx-auto w-full max-w-[1500px] px-5 py-9 md:px-10 lg:px-12">

        <header className="border-b border-white/10 pb-8">
          <p className="text-[11px] uppercase tracking-[0.3em] text-[#d6c3a1]">
            Private Estates México
          </p>

          <h1 className="mt-4 text-3xl font-light tracking-wide md:text-4xl">
            Mi dashboard
          </h1>

          <p className="mt-3 text-sm text-white/45">
            Administración de mis activos y actividad comercial.
          </p>
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {metrics.map(metric => (
            <div
              key={metric.label}
              className="rounded-2xl border border-white/10 bg-[#161719] p-5"
            >
              <p className="text-xs text-white/45">
                {metric.label}
              </p>

              <p className="mt-4 text-3xl font-light text-[#d6c3a1]">
                {metric.value}
              </p>
            </div>
          ))}
        </section>

        <h2 className="mt-12 text-xl font-light">
          Mis categorías autorizadas
        </h2>

        {inventories.length === 0 ? (
          <section className="mt-5 rounded-2xl border border-white/10 bg-[#161719] p-6">
            <h3 className="text-[#d6c3a1]">
              Sin módulos autorizados
            </h3>

            <p className="mt-3 text-sm leading-6 text-white/50">
              Contacta con la administración para revisar las autorizaciones de tu cuenta.
            </p>
          </section>
        ) : (
          <section className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {inventories.map(item => (
              <Link
                key={item.category}
                href={item.href}
                className="rounded-2xl border border-white/10 bg-[#161719] p-6 transition hover:border-[#d6c3a1]/50"
              >
                <h3 className="text-lg font-light text-[#e3d1af]">
                  {item.label}
                </h3>

                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    ["Activos", item.total],
                    ["Publicados", item.published],
                    ["No publicados", item.unpublished],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] text-white/45">
                        {label}
                      </p>

                      <p className="mt-2 text-2xl font-light text-[#d6c3a1]">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                <p className="mt-5 text-xs text-white/45">
                  {item.canPublish
                    ? "Permiso modular de publicación autorizado"
                    : "Sin permiso modular de publicación"}
                </p>

                <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-[#cbb58c]">
                  Abrir inventario →
                </p>
              </Link>
            ))}
          </section>
        )}

        <h2 className="mt-12 text-xl font-light">
          Mi administración
        </h2>

        <section className="mt-5 grid gap-4 md:grid-cols-2">
          <Link
            href="/broker/concierge"
            className="rounded-2xl border border-white/10 bg-[#161719] p-6 transition hover:border-[#d6c3a1]/50"
          >
            <h3 className="text-base text-[#e3d1af]">
              State Concierge
            </h3>

            <p className="mt-3 text-sm leading-6 text-white/45">
              Contactos, solicitudes comerciales, seguimiento y oportunidades.
            </p>

            <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-[#cbb58c]">
              Abrir Concierge →
            </p>
          </Link>

          <Link
            href="/broker/profile"
            className="rounded-2xl border border-white/10 bg-[#161719] p-6 transition hover:border-[#d6c3a1]/50"
          >
            <h3 className="text-base text-[#e3d1af]">
              Mi perfil
            </h3>

            <p className="mt-3 text-sm leading-6 text-white/45">
              Consultar y actualizar los datos de mi cuenta.
            </p>

            <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-[#cbb58c]">
              Abrir perfil →
            </p>
          </Link>
        </section>

      </div>
    </main>
  );
}
