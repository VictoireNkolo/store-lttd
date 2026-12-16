import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { aZoneDraft, InMemoryDeliveryRepository } from "../testing/in-memory-delivery";
import { deliveryTrashBin } from "./delivery-trash";

const actor = { userId: "u1" };

function setup() {
  const delivery = new InMemoryDeliveryRepository();
  const auditLog = new InMemoryAuditLog();
  return { delivery, auditLog, bin: deliveryTrashBin({ store: delivery, auditLog }) };
}

describe("delivery zone trash", () => {
  it("[BO-03.4] lists the deleted zones with their lead time, not the live ones", async () => {
    const { delivery, bin } = setup();
    const gone = delivery.given(aZoneDraft({ name: "Douala", leadTime: "48 h" }));
    delivery.given(aZoneDraft({ name: "Yaoundé" }));
    await delivery.softDeleteZone(gone);

    expect(await bin.list()).toEqual([{ kind: "deliveryZone", id: gone, name: "Douala", detail: "48 h", deletedAt: delivery.now }]);
  });

  it("[BO-03.4] restores a zone as it was, so that the checkout offers it again, and journals it", async () => {
    const { delivery, auditLog, bin } = setup();
    const id = delivery.given(aZoneDraft({ name: "Douala" }));
    await delivery.softDeleteZone(id);
    expect(await delivery.zones()).toEqual([]);

    expect(await bin.restore(actor, "deliveryZone", id)).toEqual({ name: "Douala", hidden: false });

    expect(await delivery.findZone(id)).toMatchObject({ status: "published" });
    expect(auditLog.entries[0]).toMatchObject({ action: "deliveryZone.restored", module: "delivery", entityType: "deliveryZone", entityId: id });
  });

  it("[BO-03.4] brings back hidden a published zone whose fee is no longer valid", async () => {
    const { delivery, bin } = setup();
    const id = delivery.given(aZoneDraft({ fee: -5 }));
    await delivery.softDeleteZone(id);

    expect(await bin.restore(actor, "deliveryZone", id)).toMatchObject({ hidden: true });

    expect(await delivery.findZone(id)).toMatchObject({ status: "hidden" });
  });

  it("keeps the state of a zone that was not published, and accepts a fee to be confirmed", async () => {
    const { delivery, bin } = setup();
    const draft = delivery.given(aZoneDraft({ status: "draft", fee: -5 }));
    const toConfirm = delivery.given(aZoneDraft({ fee: null }));
    await delivery.softDeleteZone(draft);
    await delivery.softDeleteZone(toConfirm);

    expect(await bin.restore(actor, "deliveryZone", draft)).toMatchObject({ hidden: false });
    expect(await bin.restore(actor, "deliveryZone", toConfirm)).toMatchObject({ hidden: false });
    expect(await delivery.findZone(draft)).toMatchObject({ status: "draft" });
  });

  it("refuses a zone that is not in the trash", async () => {
    const { delivery, bin } = setup();
    const alive = delivery.given(aZoneDraft());

    await expect(bin.restore(actor, "deliveryZone", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
