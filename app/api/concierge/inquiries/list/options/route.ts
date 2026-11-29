import {
  requireConciergeAdmin,
} from "@/lib/concierge/access";

import {
  activityReply,
  activityError,
} from "@/lib/concierge/activity-http";

import {
  getInquiryListOptions,
} from "@/lib/concierge/inquiry-list-options";

import {
  ConciergeListError,
} from "@/lib/concierge/inquiry-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireConciergeAdmin();

    const params = new URL(request.url).searchParams;

    for (const key of params.keys()) {
      if (
        key !== "category" ||
        params.getAll(key).length !== 1
      ) {
        throw new ConciergeListError(
          "Parametro de consulta invalido."
        );
      }
    }

    const result = await getInquiryListOptions(
      params.get("category") ?? ""
    );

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
