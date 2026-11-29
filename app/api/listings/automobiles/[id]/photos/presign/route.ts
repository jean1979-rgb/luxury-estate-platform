import { createPhotosPresignHandlers } from "@/lib/listings/photos-presign-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createPhotosPresignHandlers("AUTOMOBILES");

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.POST(request, context);
}

