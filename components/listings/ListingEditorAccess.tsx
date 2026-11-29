import "server-only";

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { ListingCategory } from "@/lib/listings/categories";
import { requireListingActor } from "@/lib/listings/admin-access";
import ListingEditor from "@/components/listings/ListingEditor";

type Props = {
  category: ListingCategory;
  role: "ADMIN" | "BROKER";
  editId?: string;
};

export default async function ListingEditorAccess({
  category,
  role,
  editId,
}: Props) {
  const actor = await requireListingActor(
    role,
    category
  );

  if (editId) {
    const item = await prisma.listing.findFirst({
      where: {
        id: editId,
        category,
        ...(role === "BROKER"
          ? { ownerId: actor.id }
          : {}),
      },
      select: { id: true },
    });

    if (!item) {
      notFound();
    }
  }

  return (
    <ListingEditor
      category={category}
      editId={editId}
    />
  );
}
