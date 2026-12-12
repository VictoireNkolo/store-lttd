// Menus and footer (docs/front-office/01, docs/back-office/07 §4). Pure rules: no I/O.

export const MENU_PLACEMENTS = ["main", "footerShop", "footerHelp", "footerBrand", "footerLegal"] as const;
export type MenuPlacement = (typeof MENU_PLACEMENTS)[number];

export const MENU_TARGET_KINDS = ["store", "series", "category", "brand", "page", "campaign", "url"] as const;
export type MenuTargetKind = (typeof MENU_TARGET_KINDS)[number];

export const MENU_VISIBILITIES = ["always", "campaignActive", "awardsPublished", "partnersPublished", "ambassadorsDisplayable"] as const;
export type MenuVisibility = (typeof MENU_VISIBILITIES)[number];

export type EntryStatus = "draft" | "published" | "hidden" | "archived";

export type MenuEntryRecord = {
  id: string;
  placement: MenuPlacement;
  label: string;
  targetKind: MenuTargetKind;
  targetValue: string;
  visibility: MenuVisibility;
  parentId: string | null;
  position: number;
  status: EntryStatus;
};

export type MenuEntryInput = Omit<MenuEntryRecord, "id" | "position">;

// What exists on the storefront right now; read through ports of the modules that own the contents.
export type VisibilityFacts = Record<Exclude<MenuVisibility, "always">, boolean>;

export type MenuNode = { id: string; label: string; href: string; external: boolean; targetKind: MenuTargetKind; children: MenuNode[] };

const EXTERNAL = /^https?:\/\//i;

export function isExternalTarget(value: string): boolean {
  return EXTERNAL.test(value);
}

// Only site paths and http(s) addresses are accepted as free targets: no `javascript:` or `data:` link.
export function isSafeLink(value: string): boolean {
  return (value.startsWith("/") && !value.startsWith("//")) || isExternalTarget(value);
}

export function hrefFor(entry: Pick<MenuEntryRecord, "targetKind" | "targetValue">): string {
  const value = entry.targetValue.trim();
  switch (entry.targetKind) {
    case "store":
      return "/store";
    case "series":
      return value ? `/series/${value}` : "/series";
    case "category":
      return `/store/${value}`;
    case "brand":
      return `/marques/${value}`;
    case "page":
      return `/${value}`;
    case "campaign":
      return "/soldes";
    case "url":
      return isSafeLink(value) ? value : "/";
  }
}

export function isVisible(entry: Pick<MenuEntryRecord, "visibility" | "status">, facts: VisibilityFacts): boolean {
  if (entry.status !== "published") return false;
  return entry.visibility === "always" || facts[entry.visibility];
}

function toNode(entry: MenuEntryRecord, children: MenuNode[]): MenuNode {
  const href = hrefFor(entry);
  return { id: entry.id, label: entry.label, href, external: isExternalTarget(href), targetKind: entry.targetKind, children };
}

// Entries of one placement, in order, two levels at most; hidden entries and their children are left out.
export function buildMenu(entries: readonly MenuEntryRecord[], placement: MenuPlacement, facts: VisibilityFacts): MenuNode[] {
  const visible = entries.filter((entry) => entry.placement === placement && isVisible(entry, facts)).sort((a, b) => a.position - b.position);
  const roots = visible.filter((entry) => entry.parentId === null);
  return roots.map((root) =>
    toNode(
      root,
      visible.filter((entry) => entry.parentId === root.id).map((child) => toNode(child, [])),
    ),
  );
}

export type FooterConfigRecord = {
  presentation: string;
  copyright: string;
  showAdminAccess: boolean;
  showSocialInMobile: boolean;
  creditText: string;
  creditUrl: string;
  creditNewTab: boolean;
};

export const DEFAULT_FOOTER: FooterConfigRecord = {
  presentation: "",
  copyright: "",
  showAdminAccess: true,
  showSocialInMobile: true,
  creditText: "",
  creditUrl: "",
  creditNewTab: true,
};
