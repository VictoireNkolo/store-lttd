import type { AdminActor } from "../../application/admin-actor";
import { can, type PermissionKey } from "../../application/permissions";

export type AdminNavItem = {
  id: string;
  permission: PermissionKey;
  href: string;
  icon: string;
  // false until the module's screens exist; flipped lot by lot (workflow/backlog.md).
  available: boolean;
};

export type AdminNavGroup = { id: string; items: AdminNavItem[] };

// Order imposed by the CDC 14.1 (docs/back-office/03 §1).
export const ADMIN_NAVIGATION: AdminNavGroup[] = [
  { id: "overview", items: [{ id: "dashboard", permission: "dashboard", href: "/admin", icon: "dashboard", available: true }] },
  {
    id: "catalog",
    items: [
      { id: "products", permission: "products", href: "/admin/produits", icon: "shirt", available: true },
      { id: "categories", permission: "categories", href: "/admin/categories", icon: "folder", available: true },
      { id: "series", permission: "series", href: "/admin/series", icon: "layers", available: true },
      { id: "referentials", permission: "products", href: "/admin/referentiels", icon: "palette", available: true },
    ],
  },
  {
    id: "marketing",
    items: [
      { id: "campaigns", permission: "campaigns", href: "/admin/soldes", icon: "percent", available: true },
      { id: "home", permission: "home", href: "/admin/accueil", icon: "home", available: true },
      { id: "partners", permission: "partners", href: "/admin/partenaires", icon: "handshake", available: true },
      { id: "ambassadors", permission: "ambassadors", href: "/admin/ambassadeurs", icon: "star", available: true },
      { id: "rewards", permission: "rewards", href: "/admin/rewards", icon: "trophy", available: true },
    ],
  },
  {
    id: "content",
    items: [
      { id: "pages", permission: "pages", href: "/admin/pages", icon: "file", available: true },
      { id: "menus", permission: "menus", href: "/admin/menus", icon: "list", available: true },
      { id: "media", permission: "media", href: "/admin/medias", icon: "image", available: true },
      { id: "seo", permission: "seo", href: "/admin/referencement", icon: "globe", available: true },
    ],
  },
  { id: "social", items: [{ id: "social", permission: "socialPosts", href: "/admin/reseaux", icon: "share", available: false }] },
  {
    id: "orders",
    items: [
      { id: "orders", permission: "orders", href: "/admin/commandes", icon: "clipboard", available: true },
      { id: "messages", permission: "messages", href: "/admin/messages", icon: "inbox", available: true },
      { id: "delivery", permission: "delivery", href: "/admin/livraison", icon: "truck", available: true },
    ],
  },
  {
    id: "settings",
    items: [
      { id: "settings", permission: "settings", href: "/admin/parametres", icon: "settings", available: true },
      { id: "users", permission: "users", href: "/admin/utilisateurs", icon: "users", available: true },
      { id: "auditLog", permission: "auditLog", href: "/admin/journal", icon: "history", available: true },
    ],
  },
];

// Hidden when not allowed; an empty group is hidden too (BO-02 §3).
export function visibleNavigation(actor: AdminActor, navigation: AdminNavGroup[] = ADMIN_NAVIGATION): AdminNavGroup[] {
  return navigation
    .map((group) => ({ ...group, items: group.items.filter((item) => item.available && can(actor.permissions, item.permission, "read")) }))
    .filter((group) => group.items.length > 0);
}
