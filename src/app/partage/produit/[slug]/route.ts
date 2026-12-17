import { productShareCardResponse } from "@/modules/seo/adapters/in/next/share-card-response";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  return productShareCardResponse(slug, new URL(request.url).searchParams.get("v"));
}
