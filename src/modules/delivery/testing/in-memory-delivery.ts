import { CheckoutDeliveryService } from "../application/delivery-admin";
import type { CheckoutDelivery } from "../ports/checkout-delivery";
import { DEFAULT_DELIVERY_OPTIONS, type DeliveryOptions, type DeliveryZone, type DeliveryZoneDraft } from "../application/delivery";
import type { DeliveryRepository } from "../ports/delivery-repository";

export function aZoneDraft(overrides: Partial<DeliveryZoneDraft> = {}): DeliveryZoneDraft {
  return { name: "Yaoundé (centre et quartiers proches)", fee: 1_000, leadTime: "24 h", status: "published", position: 1, ...overrides };
}

export class InMemoryDeliveryRepository implements DeliveryRepository {
  readonly zonesById = new Map<string, DeliveryZone & { deleted: boolean }>();
  private stored: DeliveryOptions = { ...DEFAULT_DELIVERY_OPTIONS };
  private sequence = 0;

  given(draft: DeliveryZoneDraft, id = `z${++this.sequence}`): string {
    this.zonesById.set(id, { ...draft, id, deleted: false });
    return id;
  }

  givenOptions(options: Partial<DeliveryOptions>): void {
    this.stored = { ...this.stored, ...options };
  }

  async zones(): Promise<DeliveryZone[]> {
    return [...this.zonesById.values()].filter((zone) => !zone.deleted);
  }

  async findZone(id: string): Promise<DeliveryZone | null> {
    const zone = this.zonesById.get(id);
    return zone && !zone.deleted ? zone : null;
  }

  async createZone(draft: DeliveryZoneDraft): Promise<string> {
    return this.given(draft);
  }

  async updateZone(id: string, draft: DeliveryZoneDraft): Promise<void> {
    this.zonesById.set(id, { ...draft, id, deleted: false });
  }

  async softDeleteZone(id: string): Promise<void> {
    const zone = this.zonesById.get(id);
    if (zone) zone.deleted = true;
  }

  async options(): Promise<DeliveryOptions> {
    return { ...this.stored };
  }

  async saveOptions(options: DeliveryOptions): Promise<void> {
    this.stored = { ...options };
  }
}

export function inMemoryCheckoutDelivery(delivery: InMemoryDeliveryRepository): CheckoutDelivery {
  return new CheckoutDeliveryService(delivery);
}
