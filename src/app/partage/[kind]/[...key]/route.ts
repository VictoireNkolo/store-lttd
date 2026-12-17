import { contentShareCardResponse } from "@/modules/seo/adapters/in/next/share-card-response";
import { shareCardKindOf } from "@/modules/seo/application/share-card";

export const runtime = "nodejs";

// Generated share card of a category, a series, a brand, a page or a campaign (decision of 17 Dec 2026).
export async function GET(request: Request, context: { params: Promise<{ kind: string; key: string[] }> }) {
  const { kind: segment, key } = await context.params;
  const kind = shareCardKindOf(segment);
  if (!kind) return new Response(null, { status: 404 });
  return contentShareCardResponse(kind, key.join("/"), new URL(request.url).searchParams.get("v"));
}
