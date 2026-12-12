import "server-only";
import { NextResponse } from "next/server";
import { storefront } from "@/composition-root";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MIN_TERM_LENGTH = 2;
const MAX_TERM_LENGTH = 80;
const NO_STORE = { "Cache-Control": "no-store" };

// Public read of one product for the modal (FO-04): the prices come from the server, like everywhere else.
export async function productRoute(_request: Request, context: { params: Promise<{ slug: string }> }): Promise<NextResponse> {
  const { slug } = await context.params;
  if (!SLUG.test(slug)) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  const product = await storefront.catalog.product(slug);
  if (!product) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  return NextResponse.json(product, { headers: NO_STORE });
}

// Suggestions while typing (FO-01 §2): after 2 characters, 5 products with image, name and price.
export async function suggestionsRoute(request: Request): Promise<NextResponse> {
  const term = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, MAX_TERM_LENGTH);
  if (term.length < MIN_TERM_LENGTH) return NextResponse.json({ suggestions: [] }, { headers: NO_STORE });
  return NextResponse.json({ suggestions: await storefront.catalog.suggestions(term) }, { headers: NO_STORE });
}
