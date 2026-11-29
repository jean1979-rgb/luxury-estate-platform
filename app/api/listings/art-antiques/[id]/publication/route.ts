import { createPublicationHandlers } from "@/lib/listings/publication-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createPublicationHandlers("ART_ANTIQUES");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.PATCH(request, context);
}

