import { createPhotosHandlers } from "@/lib/listings/photos-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createPhotosHandlers("MOTORCYCLES");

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

