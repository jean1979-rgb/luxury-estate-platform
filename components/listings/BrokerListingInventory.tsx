import Link from "next/link";
import type { ListingCategory } from "@/lib/listings/categories";
import { CATEGORY_CONFIG } from "@/lib/listings/categories";
import { listingCategoryPath } from "@/lib/listings/category-routes";
import { requireListingActor } from "@/lib/listings/admin-access";

import { prisma } from "@/lib/prisma";

export default async function BrokerListingInventory({
  category,
}: {
  category: ListingCategory;
}) {
  const categoryLabel = CATEGORY_CONFIG[category].label;
  const basePath = listingCategoryPath(category, "broker");
  const actor = await requireListingActor("BROKER", category);

  const items = await prisma.listing.findMany({
    where: {
      ownerId: actor.id,
      category,
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <main className="w-full min-w-0 px-5 py-9 text-white md:px-10 lg:px-12">
      <div className="mx-auto w-full max-w-[1500px]">
        <Link href="/broker" className="text-sm text-[#d6c3a1]">
          ← Dashboard
        </Link>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#d6c3a1]">
              Private Estates México
            </p>
            <h1 className="mt-3 text-3xl font-light">
              Mis activos · {categoryLabel}
            </h1>
            <p className="mt-3 text-sm text-white/50">
              {items.length} activos registrados
            </p>
          </div>

          <Link
            href={`${basePath}/new`}
            className="rounded-xl bg-[#d6c3a1] px-6 py-3 text-sm font-semibold text-[#111214]"
          >
            + Registrar activo
          </Link>
        </div>

        <div className="mt-10 space-y-4">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#161719] p-10 text-center text-white/50">
              Todavía no tienes activos registrados en esta categoría.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#161719] p-6"
              >
                <div className="flex flex-wrap justify-between gap-4">
                  <div>
                    <h2 className="text-lg text-white">
                      {item.title}
                    </h2>
                    <p className="mt-2 text-sm text-white/45">
                      {item.location || "Ubicación pendiente"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm text-[#d6c3a1]">
                      {item.price
                        ? `${item.currency} ${item.price}`
                        : "Precio por definir"}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-wider text-white/40">
                      {item.status}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-white/10 pt-5">
                  <Link
                    href={`${basePath}/${encodeURIComponent(item.id)}/edit`}
                    className="inline-flex rounded-xl border border-[#d6c3a1]/50 px-5 py-2.5 text-sm text-[#d6c3a1] transition hover:bg-[#d6c3a1]/10"
                  >
                    Editar activo
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
