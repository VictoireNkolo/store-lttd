import type { PublishableContent } from "../application/publish-link";

// What a publication needs to know about the content it announces. Prices are the displayed ones (campaigns port), in FCFA.
export type ContentSnapshot = {
  id: string;
  name: string;
  brand: string;
  // Public path of the content, without the origin.
  path: string;
  imageId: string | null;
  referencePrice: number | null;
  displayedPrice: number | null;
  // Published product, active or scheduled campaign, published page: something to announce.
  live: boolean;
};

// Right-hand port of the social module, fed by the public ports of the catalog, campaigns and content modules.
export interface PublishableContents {
  find(type: PublishableContent, id: string): Promise<ContentSnapshot | null>;
}
