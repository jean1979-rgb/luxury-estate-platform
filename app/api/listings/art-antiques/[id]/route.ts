import { createAssetHandlers } from "@/lib/listings/asset-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createAssetHandlers("ART_ANTIQUES");

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.GET(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handlers.PATCH(request, context);
}

