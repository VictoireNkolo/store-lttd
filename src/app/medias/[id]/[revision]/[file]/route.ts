import { serveMediaFileRoute } from "@/modules/media/adapters/in/next/media-routes";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string; revision: string; file: string }> }) {
  return serveMediaFileRoute(await context.params);
}
