import type { VisibilityFacts } from "../application/navigation";

// What exists on the storefront right now (active campaign, published awards, partners, displayable ambassadors).
// Implemented in the composition root by the modules that own those contents.
export interface ContentAvailability {
  facts(): Promise<VisibilityFacts>;
}
