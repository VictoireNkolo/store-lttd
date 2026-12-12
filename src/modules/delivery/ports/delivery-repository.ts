import type { DeliveryOptions, DeliveryZone, DeliveryZoneDraft } from "../application/delivery";

// Right-hand port of the delivery module. Deleted zones are never returned.
export interface DeliveryRepository {
  zones(): Promise<DeliveryZone[]>;
  findZone(id: string): Promise<DeliveryZone | null>;
  createZone(draft: DeliveryZoneDraft, actorId: string): Promise<string>;
  updateZone(id: string, draft: DeliveryZoneDraft, actorId: string): Promise<void>;
  softDeleteZone(id: string, actorId: string): Promise<void>;
  // The stored options, or the defaults when none were saved yet.
  options(): Promise<DeliveryOptions>;
  saveOptions(options: DeliveryOptions, actorId: string): Promise<void>;
}
