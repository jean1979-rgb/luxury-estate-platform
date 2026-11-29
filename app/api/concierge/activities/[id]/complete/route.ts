import {
  completeConciergeActivity,
} from "@/lib/concierge/activities";

import {
  activityReply,
  activityError,
  requireActivityOrigin,
} from "@/lib/concierge/activity-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: {
    params: Promise<{ id: string }>;
  }
) {
  try {
    requireActivityOrigin(request);

    const { id } = await context.params;

    await completeConciergeActivity(id);

    return activityReply({
      ok: true,
      message: "Actividad completada.",
    });

  } catch (error) {
    return activityError(error);
  }
}
