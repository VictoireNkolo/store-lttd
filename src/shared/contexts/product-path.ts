export const PRODUCT_PATH_PREFIX = "/store/produit/";

export function productPath(slug: string): string {
  return `${PRODUCT_PATH_PREFIX}${encodeURIComponent(slug)}`;
}

// The slug of a product address, or null for any other path.
export function productSlugFromPath(pathname: string): string | null {
  if (!pathname.startsWith(PRODUCT_PATH_PREFIX)) return null;
  const slug = pathname.slice(PRODUCT_PATH_PREFIX.length).split("/")[0] ?? "";
  try {
    return slug ? decodeURIComponent(slug) : null;
  } catch {
    return null;
  }
}
