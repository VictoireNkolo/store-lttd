import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { CheckoutDelivery, CheckoutDeliveryOptions } from "../ports/checkout-delivery";
import type { DeliveryRepository } from "../ports/delivery-repository";
import { DeliveryZoneNotFound, InvalidDeliveryFee, NoReceptionMode, type DeliveryOptions, type DeliveryZoneDraft } from "./delivery";

type Actor = { userId: string };
type Dependencies = { delivery: DeliveryRepository; auditLog: AuditLog };

export class SaveDeliveryZone {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; zoneId: string | null; draft: DeliveryZoneDraft }): Promise<{ zoneId: string }> {
    const { delivery, auditLog } = this.deps;
    if (input.draft.fee !== null && (!Number.isInteger(input.draft.fee) || input.draft.fee < 0)) throw new InvalidDeliveryFee();
    const before = input.zoneId ? await delivery.findZone(input.zoneId) : null;
    if (input.zoneId && !before) throw new DeliveryZoneNotFound();

    const id = input.zoneId ?? (await delivery.createZone(input.draft, input.actor.userId));
    if (input.zoneId) await delivery.updateZone(input.zoneId, input.draft, input.actor.userId);
    await auditLog.record({
      userId: input.actor.userId,
      action: input.zoneId ? "deliveryZone.updated" : "deliveryZone.created",
      module: "delivery",
      entityType: "DeliveryZone",
      entityId: id,
      before: before ? { ...before } : undefined,
      after: { ...input.draft },
    });
    return { zoneId: id };
  }
}

export class DeleteDeliveryZone {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; zoneId: string }): Promise<void> {
    const before = await this.deps.delivery.findZone(input.zoneId);
    if (!before) throw new DeliveryZoneNotFound();
    await this.deps.delivery.softDeleteZone(input.zoneId, input.actor.userId);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "deliveryZone.deleted",
      module: "delivery",
      entityType: "DeliveryZone",
      entityId: input.zoneId,
      before: { ...before },
    });
  }
}

// At least one reception mode stays enabled (docs/back-office/09 §3).
export class SaveDeliveryOptions {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; options: DeliveryOptions }): Promise<void> {
    if (!input.options.deliveryEnabled && !input.options.pickupEnabled) throw new NoReceptionMode();
    const before = await this.deps.delivery.options();
    await this.deps.delivery.saveOptions(input.options, input.actor.userId);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "deliveryOptions.updated",
      module: "delivery",
      entityType: "DeliveryOptions",
      entityId: "default",
      before: { ...before },
      after: { ...input.options },
    });
  }
}

export class CheckoutDeliveryService implements CheckoutDelivery {
  constructor(private readonly delivery: Pick<DeliveryRepository, "zones" | "options">) {}

  async options(): Promise<CheckoutDeliveryOptions> {
    const [options, zones] = await Promise.all([this.delivery.options(), this.delivery.zones()]);
    return {
      ...options,
      zones: zones
        .filter((zone) => zone.status === "published")
        .sort((a, b) => a.position - b.position)
        .map((zone) => ({ id: zone.id, name: zone.name, fee: zone.fee, leadTime: zone.leadTime })),
    };
  }
}
