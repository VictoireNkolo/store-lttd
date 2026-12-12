import type { Clock } from "@/shared/kernel/clock";
import type { AmbassadorRepository } from "../ports/ambassador-repository";
import type { AmbassadorConsentAlerts, ExpiringConsent, PublishedAmbassadors } from "../ports/published-ambassadors";
import { consentExpiresSoon, isDisplayable, toPublic, type Ambassador, type PublicAmbassador, type WearingAmbassador } from "./ambassador";

function toWearing(ambassador: Ambassador): WearingAmbassador {
  return { slug: ambassador.slug, name: ambassador.name, nickname: ambassador.nickname, profile: ambassador.profile, portraitId: ambassador.portraitId };
}

// The consent rule lives here, in one place: whatever reads ambassadors never sees one whose rights ended.
export class StoredPublishedAmbassadors implements PublishedAmbassadors, AmbassadorConsentAlerts {
  constructor(
    private readonly ambassadors: AmbassadorRepository,
    private readonly clock: Clock,
  ) {}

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

  async expiringWithin(days: number): Promise<ExpiringConsent[]> {
    const now = this.clock.now();
    return (await this.ambassadors.list())
      .filter((ambassador) => consentExpiresSoon(ambassador, now, days))
      .map((ambassador) => ({ id: ambassador.id, name: ambassador.name, consentEndDate: ambassador.consentEndDate as Date }));
  }

  private async displayable(): Promise<Ambassador[]> {
    const now = this.clock.now();
    return (await this.ambassadors.list()).filter((ambassador) => isDisplayable(ambassador, now));
  }
}
