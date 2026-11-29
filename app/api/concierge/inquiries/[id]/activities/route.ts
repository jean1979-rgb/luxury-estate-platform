import {
  createConciergeActivity,
  ConciergeActivityError,
} from "@/lib/concierge/activities";

import {
  requireConciergeActor,
} from "@/lib/concierge/access";

import {
  activityReply,
  activityError,
  requireActivityOrigin,
  readActivityInput,
} from "@/lib/concierge/activity-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: {
    params: Promise<{ id: string }>;
  }
) {
  try {
    requireActivityOrigin(request);
    await requireConciergeActor();

    const input = await readActivityInput(request);

    const allowed = new Set([
      "type",
      "subject",
      "body",
      "scheduledAt",
    ]);

    if (
      Object.keys(input).some(
        (key) => !allowed.has(key)
      )
    ) {
      throw new ConciergeActivityError(
        "Campo no permitido."
      );
    }

    const { id } = await context.params;

    const activity =
      await createConciergeActivity(id, input);

    return activityReply(
      {
        ok: true,
        id: activity.id,
        message: "Actividad registrada correctamente.",
      },
      201
    );

  } catch (error) {
    return activityError(error);
  }
}
