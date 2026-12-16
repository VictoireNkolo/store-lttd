import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { DeliveryTrash } from "../ports/delivery-trash";
import { isValidFee } from "./delivery";

// Public port of the module for the trash screen (BO-03.4). A published zone whose name or fee is no longer valid
// comes back hidden: the checkout must never offer a zone that it can not price.
export function deliveryTrashBin({ store, auditLog }: { store: DeliveryTrash; auditLog: AuditLog }): TrashBin {
  return new SingleKindTrashBin({
    kind: "deliveryZone",
    auditModule: "delivery",
    store,
    auditLog,
    describe: (zone) => ({ name: zone.name, detail: zone.leadTime || null }),
    mustComeBackHidden: async (zone) => zone.status === "published" && (zone.name.trim() === "" || !isValidFee(zone.fee)),
  });
}
