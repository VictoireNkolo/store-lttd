import type { MetadataRoute } from "next";
import { seo } from "@/composition-root";

// The indexing switch lives in the settings: generated at each request.
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { rules, sitemap } = await seo.robots();
  return { rules, ...(sitemap ? { sitemap } : {}) };
}
