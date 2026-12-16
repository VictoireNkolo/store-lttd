import { downloadPrivateDocumentRoute } from "@/modules/media/adapters/in/next/media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ folder: string; id: string }> }) {
  const { folder, id } = await context.params;
  return downloadPrivateDocumentRoute(request, folder, id);
}
