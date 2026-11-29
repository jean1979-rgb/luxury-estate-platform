import { createScenes360PresignHandlers } from "@/lib/listings/scenes360-presign-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createScenes360PresignHandlers("MOTORCYCLES");

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.POST(request, context);
}

