import ListingPublicationControl from "@/components/listings/ListingPublicationControl";

export default function YachtPublicationControl({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  return (
    <ListingPublicationControl
      category="YACHTS"
      id={id}
      status={status}
    />
  );
}
