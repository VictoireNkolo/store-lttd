export type AmbassadorStatus = "draft" | "published" | "hidden";

export const AMBASSADOR_BIO_MAX = 280;
export const CONSENT_ALERT_DAYS = 30;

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
  // Image rights (commun/07): the agreement date and the private document are both needed to publish.
  consentDate: Date | null;
  consentEndDate: Date | null;
  consentDocumentId: string | null;
  showOnHome: boolean;
  status: AmbassadorStatus;
  seoTitle: string;
  seoDescription: string;
  seoImageId: string | null;
};

export type Ambassador = AmbassadorInput & { id: string; position: number; updatedAt: Date };

// Is the agreement valid at that instant: dated, and not past its end date.
export function hasValidConsent(ambassador: Pick<Ambassador, "consentDate" | "consentEndDate">, now: Date): boolean {
  if (!ambassador.consentDate) return false;
  return ambassador.consentEndDate === null || ambassador.consentEndDate > now;
}

// The only rule that decides what the storefront shows (docs/front-office/07 §3): published and valid rights.
// At the end date the profile disappears by itself, without any action of the team.
export function isDisplayable(ambassador: Pick<Ambassador, "status" | "consentDate" | "consentEndDate">, now: Date): boolean {
  return ambassador.status === "published" && hasValidConsent(ambassador, now);
}

export type AmbassadorDisplayStatus = AmbassadorStatus | "rightsExpired";

// "Droits expirés" replaces "Publié" once the rights are over (docs/back-office/06 §5).
export function displayStatusOf(ambassador: Pick<Ambassador, "status" | "consentDate" | "consentEndDate">, now: Date): AmbassadorDisplayStatus {
  return ambassador.status === "published" && !hasValidConsent(ambassador, now) ? "rightsExpired" : ambassador.status;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Published ambassadors whose rights end within the next `days` days: the alert of the dashboard.
export function consentExpiresSoon(ambassador: Pick<Ambassador, "status" | "consentDate" | "consentEndDate">, now: Date, days: number = CONSENT_ALERT_DAYS): boolean {
  if (!isDisplayable(ambassador, now) || ambassador.consentEndDate === null) return false;
  return ambassador.consentEndDate.getTime() - now.getTime() <= days * DAY_MS;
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
