import { media, seo, settings } from "@/composition-root";
import { SeoPanel } from "./seo-panel";

// The SEO defaults and the redirections. Shared by the "Référencement" tab of the settings and by the screen of the
// editors, who have no access to the settings; the caller decides the rights from the matrix of docs/back-office/02.
export async function SeoScreen({ canManage, canDeleteRedirects }: { canManage: boolean; canDeleteRedirects: boolean }) {
  const values = await settings.reader.get("seo");
  const [images, redirects] = await Promise.all([values.defaultImageId ? media.library.summaries([values.defaultImageId]) : [], seo.listRedirects()]);
  return <SeoPanel settings={values} image={images[0] ?? null} redirects={redirects} canManage={canManage} canDeleteRedirects={canDeleteRedirects} />;
}
