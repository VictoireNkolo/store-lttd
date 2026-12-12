export type PartnerStatus = "draft" | "published" | "hidden";

export const PARTNER_DESCRIPTION_MAX = 240;

export type PartnerInput = {
  name: string;
  slug: string;
  acronym: string;
  categoryId: string;
  role: string;
  description: string;
  logoDarkId: string | null;
  logoLightId: string | null;
  link: string | null;
  openInNewTab: boolean;
  showOnHome: boolean;
  showOnPage: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  status: PartnerStatus;
};

export type Partner = PartnerInput & { id: string; position: number; updatedAt: Date };

export type PartnerCategory = { id: string; slug: string; name: string; position: number };

export type PartnerCategoryInput = { slug: string; name: string };

// A partner appears on the storefront only while it is published, inside its dates (docs/front-office/07 §5):
// a past end date hides it automatically, with no action of the team.
export function isActiveAt(partner: Pick<Partner, "status" | "startsAt" | "endsAt">, now: Date): boolean {
  if (partner.status !== "published") return false;
  if (partner.startsAt && partner.startsAt > now) return false;
  if (partner.endsAt && partner.endsAt <= now) return false;
  return true;
}

// What the card shows when there is no logo: the acronym, or else the name (docs/back-office/06 §4).
export function logoFallbackText(partner: Pick<Partner, "acronym" | "name">): string {
  return partner.acronym.trim() || partner.name;
}

// Public view of a partner: no status, no dates, nothing administrative.
export type PublicPartner = {
  slug: string;
  name: string;
  acronym: string;
  category: { slug: string; name: string };
  role: string;
  description: string;
  logoDarkId: string | null;
  logoLightId: string | null;
  link: string | null;
  openInNewTab: boolean;
};
