import {
  requireConciergeActor,
} from "@/lib/concierge/access";

import {
  activityReply,
  activityError,
} from "@/lib/concierge/activity-http";

import {
  getConciergeInquiryList,
  ConciergeListError,
} from "@/lib/concierge/inquiry-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireConciergeActor();

    const params = new URL(request.url).searchParams;

    const result =
      await getConciergeInquiryList(params);

    return activityReply({
      ok: true,
      ...result,
    });

  } catch (error) {
    if (error instanceof ConciergeListError) {
      return activityReply(
        {
          ok: false,
          message: error.message,
        },
        400
      );
    }

    return activityError(error);
  }
}
