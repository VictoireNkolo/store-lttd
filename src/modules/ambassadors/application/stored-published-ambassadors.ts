import type { AmbassadorRepository } from "../ports/ambassador-repository";
import type { PublishedAmbassadors } from "../ports/published-ambassadors";
import { isDisplayable, toPublic, type Ambassador, type PublicAmbassador, type WearingAmbassador } from "./ambassador";

function toWearing(ambassador: Ambassador): WearingAmbassador {
  return { slug: ambassador.slug, name: ambassador.name, nickname: ambassador.nickname, profile: ambassador.profile, portraitId: ambassador.portraitId };
}

// The consent rule lives here, in one place: whatever reads ambassadors never sees one without a valid consent.
export class StoredPublishedAmbassadors implements PublishedAmbassadors {
  constructor(private readonly ambassadors: AmbassadorRepository) {}

  async list(): Promise<PublicAmbassador[]> {
    return (await this.displayable()).map(toPublic);
  }

  async bySlug(slug: string): Promise<PublicAmbassador | null> {
    const found = (await this.displayable()).find((ambassador) => ambassador.slug === slug);
    return found ? toPublic(found) : null;
  }

  async forHome(): Promise<PublicAmbassador[]> {
    return (await this.displayable()).filter((ambassador) => ambassador.showOnHome).map(toPublic);
  }

  async wearingProduct(productId: string): Promise<WearingAmbassador[]> {
    return (await this.displayable()).filter((ambassador) => ambassador.productIds.includes(productId)).map(toWearing);
  }

  async wearingProducts(productIds: readonly string[]): Promise<Record<string, WearingAmbassador[]>> {
    const displayable = await this.displayable();
    return Object.fromEntries(productIds.map((productId) => [productId, displayable.filter((ambassador) => ambassador.productIds.includes(productId)).map(toWearing)]));
  }

  private async displayable(): Promise<Ambassador[]> {
    return (await this.ambassadors.list()).filter(isDisplayable);
  }
}
