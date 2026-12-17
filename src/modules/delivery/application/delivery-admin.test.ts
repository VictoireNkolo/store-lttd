import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { aZoneDraft, InMemoryDeliveryRepository } from "../testing/in-memory-delivery";
import { DEFAULT_DELIVERY_OPTIONS, InvalidDeliveryFee, NoReceptionMode } from "./delivery";
import { CheckoutDeliveryService, DeleteDeliveryZone, SaveDeliveryOptions, SaveDeliveryZone } from "./delivery-admin";

const actor = { userId: "u1" };

function setup() {
  const delivery = new InMemoryDeliveryRepository();
  const auditLog = new InMemoryAuditLog();
  return { delivery, auditLog, deps: { delivery, auditLog } };
}

describe("delivery administration", () => {
  it("creates a zone with a fee « à confirmer » and journals it", async () => {
    const { deps, delivery, auditLog } = setup();
    const { zoneId } = await new SaveDeliveryZone(deps).execute({ actor, zoneId: null, draft: aZoneDraft({ name: "Autre ville", fee: null }) });

    expect((await delivery.findZone(zoneId))?.fee).toBeNull();
    expect(auditLog.actions()).toEqual(["deliveryZone.created"]);
  });

  it("refuses a negative fee", async () => {
    const { deps } = setup();
    await expect(new SaveDeliveryZone(deps).execute({ actor, zoneId: null, draft: aZoneDraft({ fee: -1 }) })).rejects.toBeInstanceOf(InvalidDeliveryFee);
  });

  it("deletes a zone: it leaves the checkout", async () => {
    const { deps, delivery } = setup();
    const id = delivery.given(aZoneDraft());
    await new DeleteDeliveryZone(deps).execute({ actor, zoneId: id });

    expect((await new CheckoutDeliveryService(delivery).options()).zones).toEqual([]);
  });

  it("keeps at least one reception mode enabled", async () => {
    const { deps } = setup();
    const options = { ...DEFAULT_DELIVERY_OPTIONS, deliveryEnabled: false, pickupEnabled: false };
    await expect(new SaveDeliveryOptions(deps).execute({ actor, options })).rejects.toBeInstanceOf(NoReceptionMode);
  });

  it("[BO-09.7] disabling delivery removes it from the checkout options", async () => {
    const { deps, delivery, auditLog } = setup();
    await new SaveDeliveryOptions(deps).execute({ actor, options: { ...DEFAULT_DELIVERY_OPTIONS, deliveryEnabled: false } });

    expect((await new CheckoutDeliveryService(delivery).options()).deliveryEnabled).toBe(false);
    expect(auditLog.entries[0]).toMatchObject({ action: "deliveryOptions.updated", before: { deliveryEnabled: true }, after: { deliveryEnabled: false } });
  });

  it("[FO-06.7] offers the administered confirmation texts to the checkout, with defaults", async () => {
    const { deps, delivery } = setup();
    const defaults = await new CheckoutDeliveryService(delivery).options();
    expect(defaults.confirmationLabel).toBe("Je confirme ma commande");
    expect(defaults.confirmationText).toContain("manager");

    await new SaveDeliveryOptions(deps).execute({ actor, options: { ...DEFAULT_DELIVERY_OPTIONS, confirmationText: "Texte modifié." } });
    expect((await new CheckoutDeliveryService(delivery).options()).confirmationText).toBe("Texte modifié.");
  });

  it("[FO-06.8] the delivery reminder under the cart total is its own administered text, journaled (decision of 17 Dec 2026)", async () => {
    const { deps, delivery, auditLog } = setup();
    expect((await new CheckoutDeliveryService(delivery).options()).cartReassurance).toBe("");

    await new SaveDeliveryOptions(deps).execute({ actor, options: { ...DEFAULT_DELIVERY_OPTIONS, cartReassurance: "Livraison 24 h à Yaoundé, retrait gratuit." } });

    expect((await new CheckoutDeliveryService(delivery).options()).cartReassurance).toBe("Livraison 24 h à Yaoundé, retrait gratuit.");
    expect(auditLog.entries[0]).toMatchObject({ action: "deliveryOptions.updated", before: { cartReassurance: "" }, after: { cartReassurance: "Livraison 24 h à Yaoundé, retrait gratuit." } });
  });

  it("offers only published zones, in their order", async () => {
    const { delivery } = setup();
    delivery.given(aZoneDraft({ name: "Douala", position: 3 }));
    delivery.given(aZoneDraft({ name: "Centre", position: 1 }));
    delivery.given(aZoneDraft({ name: "Masquée", position: 2, status: "hidden" }));

    expect((await new CheckoutDeliveryService(delivery).options()).zones.map((zone) => zone.name)).toEqual(["Centre", "Douala"]);
  });
});
