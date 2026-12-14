import type { MetadataRoute } from "next";
import { seo } from "@/composition-root";
import { appOrigin } from "@/shared/http/app-origin";

// The published contents change without a deployment: generated at each request (docs/back-office/07 §6).
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = appOrigin();
  return (await seo.sitemap()).map((url) => ({ url: `${origin}${url.path}`, ...(url.lastModified ? { lastModified: url.lastModified } : {}) }));
}
