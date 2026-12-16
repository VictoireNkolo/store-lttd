import type { PublishableContent } from "../../application/publish-link";
import type { ContentSnapshot, PublishableContents } from "../../ports/publishable-contents";

// What the composition root reads from the public ports of the other modules.
type Sources = {
  product(id: string): Promise<{ id: string; name: string; slug: string; imageId: string | null; published: boolean } | null>;
  price(productId: string): Promise<{ referencePrice: number; displayPrice: number } | null>;
  campaign(id: string): Promise<{ id: string; name: string; slug: string; imageId: string | null; running: boolean } | null>;
  page(id: string): Promise<{ id: string; title: string; slug: string; imageId: string | null; published: boolean } | null>;
};

export class PublicPortsContents implements PublishableContents {
  constructor(private readonly sources: Sources) {}

  async find(type: PublishableContent, id: string): Promise<ContentSnapshot | null> {
    if (type === "product") return this.product(id);
    if (type === "campaign") {
      const campaign = await this.sources.campaign(id);
      return campaign ? { id: campaign.id, name: campaign.name, brand: "", path: `/soldes/${encodeURIComponent(campaign.slug)}`, imageId: campaign.imageId, referencePrice: null, displayedPrice: null, live: campaign.running } : null;
    }
    const page = await this.sources.page(id);
    return page ? { id: page.id, name: page.title, brand: "", path: `/${encodeURIComponent(page.slug)}`, imageId: page.imageId, referencePrice: null, displayedPrice: null, live: page.published } : null;
  }

  private async product(id: string): Promise<ContentSnapshot | null> {
    const product = await this.sources.product(id);
    if (!product) return null;
    const price = await this.sources.price(product.id);
    return {
      id: product.id,
      name: product.name,
      brand: "",
      path: `/store/produit/${encodeURIComponent(product.slug)}`,
      imageId: product.imageId,
      referencePrice: price?.referencePrice ?? null,
      displayedPrice: price?.displayPrice ?? null,
      live: product.published,
    };
  }
}
