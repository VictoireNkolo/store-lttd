import type { RefreshTargets } from "@/shared/kernel/refresh-targets";
import { CAMPAIGNS_CACHE_TAG } from "./campaign-showcase";

export const CAMPAIGNS_REFRESH: RefreshTargets = { tags: [CAMPAIGNS_CACHE_TAG, "products", "home"], paths: ["/admin/soldes"] };
