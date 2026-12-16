import { uploadPrivateDocumentRoute } from "@/modules/media/adapters/in/next/media-routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ folder: string }> }) {
  return uploadPrivateDocumentRoute(request, (await context.params).folder);
}
