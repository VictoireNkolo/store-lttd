import { cropSourceRoute } from "@/modules/media/adapters/in/next/media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return cropSourceRoute(request, (await context.params).id);
}
