import { createScenes360Handlers } from "@/lib/listings/scenes360-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createScenes360Handlers("ART_ANTIQUES");

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.GET(request, context);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.PUT(request, context);
}

