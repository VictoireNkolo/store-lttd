import { visualRoute } from "@/modules/social/adapters/in/next/social-visual-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return visualRoute(request, (await context.params).id);
}
