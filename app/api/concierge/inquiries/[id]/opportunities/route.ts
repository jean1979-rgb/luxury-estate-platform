import {
  createConciergeOpportunity,
} from "@/lib/concierge/opportunities";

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

    const input =
      await readActivityInput(request);

    const { id } = await context.params;

    const opportunity =
      await createConciergeOpportunity(id, input);

    return activityReply(
      {
        ok: true,
        id: opportunity.id,
        message: "Oportunidad creada correctamente.",
      },
      201
    );

  } catch (error) {
    return activityError(error);
  }
}
