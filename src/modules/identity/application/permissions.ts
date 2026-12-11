export const PERMISSION_KEYS = [
  "dashboard",
  "categories",
  "series",
  "products",
  "stock",
  "campaigns",
  "featured",
  "home",
  "ambassadors",
  "rewards",
  "partners",
  "pages",
  "menus",
  "credit",
  "media",
  "seo",
  "socialAccounts",
  "socialPosts",
  "orders",
  "messages",
  "delivery",
  "settings",
  "users",
  "auditLog",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type AccessLevel = "read" | "manage";

export type RolePermissions = Partial<Record<PermissionKey, AccessLevel | null>>;

export const ROLE_CODES = ["SUPER_ADMIN", "SHOP_ADMIN", "EDITOR", "ORDER_MANAGER"] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export function can(permissions: RolePermissions, key: PermissionKey, level: AccessLevel): boolean {
  const granted = permissions[key];
  if (!granted) return false;
  return level === "read" || granted === "manage";
}

const m = "manage" as const;
const r = "read" as const;

// Seeded defaults of docs/back-office/02 §2; the Super administrator can edit them (Role.permissions).
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleCode, RolePermissions> = {
  SUPER_ADMIN: {
    dashboard: r, categories: m, series: m, products: m, stock: m, campaigns: m, featured: m, home: m,
    ambassadors: m, rewards: m, partners: m, pages: m, menus: m, credit: m, media: m, seo: m,
    socialAccounts: m, socialPosts: m, orders: m, messages: m, delivery: m, settings: m, users: m, auditLog: r,
  },
  SHOP_ADMIN: {
    dashboard: r, categories: m, series: m, products: m, stock: m, campaigns: m, featured: m, home: m,
    ambassadors: m, rewards: m, partners: m, pages: m, menus: m, credit: r, media: m, seo: m,
    socialAccounts: r, socialPosts: m, orders: m, messages: m, delivery: m, settings: r,
  },
  EDITOR: {
    dashboard: r, categories: r, series: r, products: r, stock: r, campaigns: r, featured: m, home: m,
    ambassadors: m, rewards: m, partners: m, pages: m, menus: m, credit: r, media: m, seo: m, socialPosts: m,
  },
  ORDER_MANAGER: {
    dashboard: r, categories: r, series: r, products: r, stock: m, media: r, orders: m, messages: m, delivery: r,
  },
};
