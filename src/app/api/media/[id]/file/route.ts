import { replaceMediaFileRoute } from "@/modules/media/adapters/in/next/media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  return replaceMediaFileRoute(request, (await context.params).id);
}
