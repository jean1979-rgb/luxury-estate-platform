import ListingEditorAccess from "@/components/listings/ListingEditorAccess";

export const dynamic = "force-dynamic";

export default function NewListingPage() {
  return (
    <ListingEditorAccess
      category="ART_ANTIQUES"
      role="BROKER"
    />
  );
}
