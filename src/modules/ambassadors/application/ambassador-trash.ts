import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { ProductDirectory } from "@/modules/catalog/ports/product-directory";
import { areMediaUsable, type MediaUsability } from "@/shared/kernel/media-references";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { AmbassadorTrash } from "../ports/ambassador-trash";

type Dependencies = { store: AmbassadorTrash; auditLog: AuditLog; media: MediaUsability; products: Pick<ProductDirectory, "byIds"> };

// Public port of the module for the trash screen (BO-03.4). A published ambassador keeps its place only if the rules
// of publication still hold: image rights (date and private document), portrait, photos and worn products. Otherwise
// it comes back hidden: no consent, no publication (commun/07).
export function ambassadorTrashBin({ store, auditLog, media, products }: Dependencies): TrashBin {
  return new SingleKindTrashBin({
    kind: "ambassador",
    auditModule: "ambassadors",
    store,
    auditLog,
    describe: (ambassador) => ({ name: ambassador.name, detail: ambassador.nickname || ambassador.profile || null }),
    mustComeBackHidden: async (ambassador) => {
      if (ambassador.status !== "published") return false;
      if (!ambassador.consentDate || !ambassador.consentDocumentId || !ambassador.portraitId) return true;
      if (!(await areMediaUsable(media, [ambassador.portraitId, ambassador.seoImageId, ...ambassador.galleryIds], { kinds: ["image"] }))) return true;
      if (!(await areMediaUsable(media, [ambassador.consentDocumentId], { altOptional: true, kinds: ["pdf"], visibility: "private" }))) return true;
      const productIds = [...new Set(ambassador.productIds)];
      return (await products.byIds(productIds)).length !== productIds.length;
    },
  });
}
