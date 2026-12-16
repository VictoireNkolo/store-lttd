import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { ProductDirectory } from "@/modules/catalog/ports/product-directory";
import { areMediaUsable, type MediaUsability } from "@/shared/kernel/media-references";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { AwardRepository } from "../ports/award-repository";
import type { AwardTrash } from "../ports/award-trash";
import { missingFields } from "./award";

type Dependencies = { store: AwardTrash; auditLog: AuditLog; media: MediaUsability; products: Pick<ProductDirectory, "byIds">; awards: Pick<AwardRepository, "findCategory"> };

// Public port of the module for the trash screen (BO-03.4). A published award comes back hidden when it is no longer
// complete (mandatory fields and media, category, worn products): the form would refuse to save it as it is.
export function awardTrashBin({ store, auditLog, media, products, awards }: Dependencies): TrashBin {
  return new SingleKindTrashBin({
    kind: "award",
    auditModule: "rewards",
    store,
    auditLog,
    describe: (award) => ({ name: award.name, detail: String(award.year) }),
    mustComeBackHidden: async (award) => {
      if (award.status !== "published") return false;
      if (missingFields(award).length > 0) return true;
      if (!award.categoryId || !(await awards.findCategory(award.categoryId))) return true;
      if (!(await areMediaUsable(media, [award.photoId, award.trophyPhotoId, award.seoImageId, ...award.ceremonyPhotoIds], { kinds: ["image"] }))) return true;
      if (!(await areMediaUsable(media, [award.certificateId], { altOptional: true }))) return true;
      const productIds = [...new Set(award.productIds)];
      return (await products.byIds(productIds)).length !== productIds.length;
    },
  });
}
