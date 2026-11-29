import ListingEditorAccess from "@/components/listings/ListingEditorAccess";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditListingPage({
  params,
}: Props) {
  const { id } = await params;

  return (
    <ListingEditorAccess
      category="ART_ANTIQUES"
      role="BROKER"
      editId={id}
    />
  );
}
