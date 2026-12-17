export type AmbassadorStatus = "draft" | "published" | "hidden";

export const AMBASSADOR_BIO_MAX = 280;

export type AmbassadorVideo = { url: string; caption: string };
export type AmbassadorCampaign = { title: string; text: string; period: string };

export type AmbassadorInput = {
  name: string;
  nickname: string;
  slug: string;
  profile: string;
  portraitId: string | null;
  bio: string;
  instagram: string;
  tiktok: string;
  otherLinks: string[];
  lookCaption: string;
  galleryIds: string[];
  videos: AmbassadorVideo[];
  productIds: string[];
  campaigns: AmbassadorCampaign[];
  // Image rights (commun/07): the agreement date and the private document are both needed to publish. The consent
  // never expires (decision of 17 Dec 2026): it holds until the document is removed.
  consentDate: Date | null;
  consentDocumentId: string | null;
  showOnHome: boolean;
  status: AmbassadorStatus;
  seoTitle: string;
  seoDescription: string;
  seoImageId: string | null;
};

export type Ambassador = AmbassadorInput & { id: string; position: number; updatedAt: Date };

// The agreement holds while it is dated and its signed document is kept: removing the document withdraws it.
export function hasValidConsent(ambassador: Pick<Ambassador, "consentDate" | "consentDocumentId">): boolean {
  return ambassador.consentDate !== null && ambassador.consentDocumentId !== null;
}

// The only rule that decides what the storefront shows (docs/front-office/07 §3): published and a valid consent.
export function isDisplayable(ambassador: Pick<Ambassador, "status" | "consentDate" | "consentDocumentId">): boolean {
  return ambassador.status === "published" && hasValidConsent(ambassador);
}

export type AmbassadorDisplayStatus = AmbassadorStatus | "consentMissing";

// "Sans consentement" replaces "Publié" when a published ambassador has no valid consent: it is not shown.
export function displayStatusOf(ambassador: Pick<Ambassador, "status" | "consentDate" | "consentDocumentId">): AmbassadorDisplayStatus {
  return ambassador.status === "published" && !hasValidConsent(ambassador) ? "consentMissing" : ambassador.status;
}

// Public view of an ambassador: nothing about the consent, no status.
export type PublicAmbassador = {
  slug: string;
  name: string;
  nickname: string;
  profile: string;
  portraitId: string | null;
  bio: string;
  instagram: string;
  tiktok: string;
  otherLinks: string[];
  lookCaption: string;
  galleryIds: string[];
  videos: AmbassadorVideo[];
  productIds: string[];
  campaigns: AmbassadorCampaign[];
};

// Short card of an ambassador for the "Porté par" block of the product modal.
export type WearingAmbassador = { slug: string; name: string; nickname: string; profile: string; portraitId: string | null };

export function toPublic(ambassador: Ambassador): PublicAmbassador {
  return {
    slug: ambassador.slug,
    name: ambassador.name,
    nickname: ambassador.nickname,
    profile: ambassador.profile,
    portraitId: ambassador.portraitId,
    bio: ambassador.bio,
    instagram: ambassador.instagram,
    tiktok: ambassador.tiktok,
    otherLinks: ambassador.otherLinks,
    lookCaption: ambassador.lookCaption,
    galleryIds: ambassador.galleryIds,
    videos: ambassador.videos,
    productIds: ambassador.productIds,
    campaigns: ambassador.campaigns,
  };
}

// Handle or address typed by the team → address of the profile.
export function socialUrl(network: "instagram" | "tiktok", value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const handle = trimmed.replace(/^@/, "");
  return network === "instagram" ? `https://www.instagram.com/${handle}` : `https://www.tiktok.com/@${handle}`;
}
