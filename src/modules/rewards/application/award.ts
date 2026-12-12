import type { RichDoc } from "@/shared/kernel/rich-text";

export type AwardStatus = "draft" | "published" | "hidden";
export const AWARD_LAUREATES = ["brand", "founder", "ambassador", "collection"] as const;
export type AwardLaureate = (typeof AWARD_LAUREATES)[number];

export type AwardInput = {
  name: string;
  slug: string;
  event: string;
  organizer: string;
  categoryId: string | null;
  year: number;
  month: number | null;
  location: string;
  laureate: AwardLaureate;
  presentation: RichDoc;
  // Mandatory media (decision of 1 Dec 2026): the main photo, the trophy, the certificate and at least one ceremony photo.
  photoId: string | null;
  trophyPhotoId: string | null;
  certificateId: string | null;
  ceremonyPhotoIds: string[];
  externalLink: string | null;
  productIds: string[];
  showOnHome: boolean;
  status: AwardStatus;
  seoTitle: string;
  seoDescription: string;
  seoImageId: string | null;
};

export type Award = AwardInput & { id: string; position: number; updatedAt: Date };

export type AwardCategory = { id: string; name: string; status: "published" | "hidden"; position: number };

export const REQUIRED_FIELDS = ["name", "event", "organizer", "category", "year", "photo", "trophyPhoto", "certificate", "ceremonyPhotos"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];

// What is still missing for the award to be complete: the list shows "N éléments à compléter" (docs/back-office/06 §6).
export function missingFields(award: Pick<AwardInput, "name" | "event" | "organizer" | "categoryId" | "year" | "photoId" | "trophyPhotoId" | "certificateId" | "ceremonyPhotoIds">): RequiredField[] {
  const missing: RequiredField[] = [];
  if (!award.name.trim()) missing.push("name");
  if (!award.event.trim()) missing.push("event");
  if (!award.organizer.trim()) missing.push("organizer");
  if (!award.categoryId) missing.push("category");
  if (!award.year) missing.push("year");
  if (!award.photoId) missing.push("photo");
  if (!award.trophyPhotoId) missing.push("trophyPhoto");
  if (!award.certificateId) missing.push("certificate");
  if (award.ceremonyPhotoIds.length === 0) missing.push("ceremonyPhotos");
  return missing;
}

export type PublicAward = {
  slug: string;
  name: string;
  event: string;
  organizer: string;
  category: { id: string; name: string } | null;
  year: number;
  month: number | null;
  location: string;
  laureate: AwardLaureate;
  presentation: RichDoc;
  photoId: string | null;
  trophyPhotoId: string | null;
  certificateId: string | null;
  ceremonyPhotoIds: string[];
  externalLink: string | null;
  productIds: string[];
};

export type AwardOrder = "chronological" | "manual";

// Chronological descending (year, then month, then manual position) or the manual order of the admin.
export function sortAwards<T extends { year: number; month: number | null; position: number }>(awards: readonly T[], order: AwardOrder): T[] {
  const sorted = [...awards];
  if (order === "manual") return sorted.sort((a, b) => a.position - b.position);
  return sorted.sort((a, b) => b.year - a.year || (b.month ?? 0) - (a.month ?? 0) || a.position - b.position);
}

export type KeyFigures = { awards: number; years: number; events: number };

// Key figures of the page, computed from the published awards (never typed).
export function keyFiguresOf(awards: readonly Pick<PublicAward, "year" | "event">[]): KeyFigures {
  return { awards: awards.length, years: new Set(awards.map((award) => award.year)).size, events: new Set(awards.map((award) => award.event.trim().toLowerCase())).size };
}
