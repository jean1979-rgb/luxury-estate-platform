import type { Metadata } from "next";
import ListingDetail, {
  getListingMetadata,
} from "@/components/listings/ListingDetail";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: Props): Promise<Metadata> {
  const { id } = await params;
  return getListingMetadata("AUTOMOBILES", id);
}

export default async function DetailPage({
  params,
}: Props) {
  const { id } = await params;

  return (
    <ListingDetail
      category="AUTOMOBILES"
      id={id}
    />
  );
}
