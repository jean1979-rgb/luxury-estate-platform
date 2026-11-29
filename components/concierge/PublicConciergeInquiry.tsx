import "server-only";

import ConciergeInquiryForm from "@/components/concierge/ConciergeInquiryForm";
import type { ConciergeAssetReference } from "@/lib/concierge/config";

type Props = {
  asset: ConciergeAssetReference;
  assetTitle: string;
};

export default function PublicConciergeInquiry({
  asset,
  assetTitle,
}: Props) {
  if (
    process.env.CONCIERGE_PUBLIC_INTAKE_ENABLED !== "true"
  ) {
    return null;
  }

  const privacyVersion =
    process.env.CONCIERGE_PRIVACY_VERSION;

  const privacyUrl =
    process.env.CONCIERGE_PRIVACY_URL;

  if (
    !privacyVersion?.trim() ||
    !privacyUrl ||
    !/^https:\/\/(?:www\.)?privateestatesmexico\.com\//.test(
      privacyUrl
    )
  ) {
    return null;
  }

  return (
    <ConciergeInquiryForm
      asset={asset}
      assetTitle={assetTitle}
      privacyVersion={privacyVersion}
      privacyUrl={privacyUrl}
    />
  );
}
