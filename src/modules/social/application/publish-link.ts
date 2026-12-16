// Contents that can be turned into a publication from their own sheet (BO-08 §3).
export const PUBLISHABLE_CONTENT = ["product", "campaign", "page"] as const;
export type PublishableContent = (typeof PUBLISHABLE_CONTENT)[number];

// Query parameter of the publications tab that prefills the creation form with the content (French, like the admin addresses).
export const PUBLISH_PARAM: Record<PublishableContent, string> = { product: "produit", campaign: "campagne", page: "page" };

export function publishOnSocialHref(type: PublishableContent, id: string): string {
  return `/admin/reseaux?onglet=publications&${PUBLISH_PARAM[type]}=${encodeURIComponent(id)}`;
}
