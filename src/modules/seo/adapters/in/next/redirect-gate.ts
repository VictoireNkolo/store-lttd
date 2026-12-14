import { seo } from "@/composition-root";
import { logger } from "@/shared/logging/logger";

// BO-07.7: an old address answers with a 301 to the current one. Never throws: if the database fails,
// the request goes on and the page itself answers.
export async function redirectTargetOf(pathname: string): Promise<string | null> {
  if (pathname === "/") return null;
  try {
    return await seo.redirects.resolve(pathname);
  } catch (error) {
    logger.error({ err: error }, "redirect lookup failed: serving the request");
    return null;
  }
}
