import { z } from "zod";
import type { Block } from "./page-blocks";

export const PAGE_KINDS = ["system", "institutional", "module"] as const;
export type PageKind = (typeof PAGE_KINDS)[number];
export type PageStatus = "draft" | "published" | "hidden" | "archived";

// Slugs that belong to the application: a page created in the admin can never take them (BO-07 §1).
export const RESERVED_SLUGS: readonly string[] = [
  "admin", "api", "store", "panier", "series", "produit", "recherche", "maintenance", "medias", "sitemap.xml", "robots.txt",
  "accueil", "contact", "partenaires", "ambassadeurs", "rewards", "guide-des-tailles", "commande", "merci", "livraison-retours",
];

// The "Livraison et retours" page: made of blocks like any institutional page, but the application relies on it (its introduction
// is the reassurance of the cart, its zones come from the delivery module). Its address is locked and it cannot be deleted.
export const DELIVERY_PAGE_SLUG = "livraison-retours";
const LOCKED_INSTITUTIONAL_SLUGS: readonly string[] = [DELIVERY_PAGE_SLUG];

// The system and module pages of docs/back-office/07 §1: seeded, never deleted, slug locked.
export const PROTECTED_PAGES = [
  { slug: "accueil", kind: "system" },
  { slug: "store", kind: "system" },
  { slug: "contact", kind: "system" },
  { slug: "ambassadeurs", kind: "module" },
  { slug: "rewards", kind: "module" },
  { slug: "partenaires", kind: "module" },
  // Title, introduction and SEO of /guide-des-tailles; the tables come from the size charts (FO-07 §8).
  { slug: "guide-des-tailles", kind: "module" },
] as const satisfies readonly { slug: string; kind: PageKind }[];

export type PageContent = {
  title: string;
  lead: string;
  blocks: Block[];
  bannerId: string | null;
  seoTitle: string;
  seoDescription: string;
  seoImageId: string | null;
};

export type Page = {
  id: string;
  slug: string;
  kind: PageKind;
  status: PageStatus;
  // Working copy edited in the admin.
  draft: PageContent;
  // What the storefront renders: the content of the last publication.
  published: PageContent | null;
  publishedAt: Date | null;
  settings: Record<string, unknown>;
  position: number;
  updatedAt: Date;
  // Set while the page is in the trash: the status it had when it was deleted (decision of 16 Dec 2026).
  statusBeforeDeletion?: PageStatus;
};

export type PageVersion = { id: string; pageId: string; content: PageContent; authorId: string | null; createdAt: Date };

export const SEO_LIMITS = { title: 60, description: 160 } as const;

export const EMPTY_CONTENT: PageContent = { title: "", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null };

export function hasUnpublishedChanges(page: Page): boolean {
  return page.published === null || JSON.stringify(page.published) !== JSON.stringify(page.draft);
}

// Only the institutional pages are made of blocks; system and module pages only have their texts (BO-07 §1).
export function hasBlocks(kind: PageKind): boolean {
  return kind === "institutional";
}

export function isProtected(kind: PageKind): boolean {
  return kind !== "institutional";
}

// Address locked and deletion refused: the protected pages, and the institutional ones that the application relies on.
export function isLocked(page: Pick<Page, "kind" | "slug">): boolean {
  return isProtected(page.kind) || LOCKED_INSTITUTIONAL_SLUGS.includes(page.slug);
}

// Settings of the Contact page (docs/back-office/07 §2). Defaults make a page without settings usable.
export const CONTACT_SUBJECT_BECOME_PARTNER = "Devenir partenaire";
export const CONTACT_SUBJECT_BECOME_AMBASSADOR = "Devenir ambassadeur";
const PROTECTED_SUBJECTS = [CONTACT_SUBJECT_BECOME_PARTNER, CONTACT_SUBJECT_BECOME_AMBASSADOR];

export const contactSettingsSchema = z.object({
  boxTitle: z.string().trim().max(120).default(""),
  boxText: z.string().trim().max(400).default(""),
  subjects: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  buttonLabel: z.string().trim().min(1).max(60).default("Continuer sur WhatsApp"),
  redirectDelaySeconds: z.number().int().min(0).max(10).default(3),
  notice: z.string().trim().max(300).default(""),
  showMap: z.boolean().default(true),
});
export type ContactPageSettings = z.output<typeof contactSettingsSchema>;

export function parseContactSettings(raw: unknown): ContactPageSettings {
  return contactSettingsSchema.parse(raw ?? {});
}

// "Devenir partenaire" and "Devenir ambassadeur" stay in the list while the buttons of the site use them (BO-07 §2).
export function missingProtectedSubjects(subjects: readonly string[]): string[] {
  return PROTECTED_SUBJECTS.filter((subject) => !subjects.includes(subject));
}

export const moduleOptionsSchema = z.object({
  groupByType: z.boolean().default(false),
  order: z.enum(["chronological", "manual"]).default("chronological"),
  grouping: z.enum(["none", "year", "category"]).default("none"),
  keyFigures: z.boolean().default(false),
});
export type ModulePageOptions = z.output<typeof moduleOptionsSchema>;

export function parseModuleOptions(raw: unknown): ModulePageOptions {
  return moduleOptionsSchema.parse(raw ?? {});
}
