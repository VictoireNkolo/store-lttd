import type { RefreshTargets } from "@/shared/kernel/refresh-targets";

export const CATALOG_REFRESH: RefreshTargets = { tags: ["products", "categories", "menus", "home", "series", "brands"], paths: ["/admin/produits", "/admin/corbeille"] };
