import {
  activityReply,
  activityError,
} from "@/lib/concierge/activity-http";

import {
  isConciergeCategory,
} from "@/lib/concierge/config";

import {
  requireConciergeAdmin,
} from "@/lib/concierge/access";

import {
  getManualInquiryOptions,
  ManualOptionsError,
} from "@/lib/concierge/manual-options";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireConciergeAdmin();

    const params = new URL(request.url).searchParams;

    const category = params.get("category");
    const search = params.get("q") ?? "";
    const rawPage = params.get("page") ?? "1";

    if (
      !isConciergeCategory(category) ||
      search.length > 120 ||
      !/^[1-9][0-9]{0,4}$/.test(rawPage)
    ) {
      return activityReply(
        {
          ok: false,
          message: "Parametros de busqueda invalidos.",
        },
        400
      );
    }

    const options = await getManualInquiryOptions(
      category,
      search,
      Number(rawPage)
    );

    return activityReply(
      { ok: true, ...options },
      200
    );

  } catch (error) {
    if (error instanceof ManualOptionsError) {
      return activityReply(
        { ok: false, message: error.message },
        400
      );
    }

    return activityError(error);
  }
}
