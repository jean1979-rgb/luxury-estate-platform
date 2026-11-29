import { createPhotosPresignHandlers } from "@/lib/listings/photos-presign-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createPhotosPresignHandlers("MOTORCYCLES");

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.POST(request, context);
}

