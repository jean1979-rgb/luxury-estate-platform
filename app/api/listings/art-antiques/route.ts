import { createInventoryHandlers } from "@/lib/listings/inventory-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handlers = createInventoryHandlers("ART_ANTIQUES");

export async function GET() {
  return handlers.GET();
}

export async function POST(request: Request) {
  return handlers.POST(request);
}

