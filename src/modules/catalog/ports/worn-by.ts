import type { MediaView } from "@/modules/media/ports/media-lookup";

export type WornByView = { name: string; href: string; portrait: MediaView | null };

// Ambassadors who wear a product ("Porté par", FO-04 §2). Public port implemented by the ambassadors module
// (only ambassadors with a valid consent); until it exists nobody is listed.
export interface WornByReader {
  wornBy(productId: string): Promise<WornByView[]>;
}

export const NO_WORN_BY: WornByReader = { wornBy: async () => [] };
