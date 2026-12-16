import { productShareCardResponse } from "@/modules/seo/adapters/in/next/product-share-card";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  return productShareCardResponse(slug, new URL(request.url).searchParams.has("v"));
}
