import { createPublicationHandlers } from "@/lib/listings/publication-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createPublicationHandlers("AUTOMOBILES");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.PATCH(request, context);
}

