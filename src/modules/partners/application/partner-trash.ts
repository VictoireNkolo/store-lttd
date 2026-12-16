import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { areMediaUsable, type MediaUsability } from "@/shared/kernel/media-references";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { PartnerTrash } from "../ports/partner-trash";

// Public port of the module for the trash screen (BO-03.4). A published partner comes back hidden when one of its
// logos is gone or no longer fit (raster image or SVG with its alternative text): a card must never show a broken logo.
export function partnerTrashBin({ store, auditLog, media }: { store: PartnerTrash; auditLog: AuditLog; media: MediaUsability }): TrashBin {
  return new SingleKindTrashBin({
    kind: "partner",
    auditModule: "partners",
    store,
    auditLog,
    describe: (partner) => ({ name: partner.name, detail: partner.acronym || null }),
    mustComeBackHidden: async (partner) => partner.status === "published" && !(await areMediaUsable(media, [partner.logoDarkId, partner.logoLightId], { kinds: ["image", "svg"] })),
  });
}
