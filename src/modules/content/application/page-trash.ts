import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { PageTrash } from "../ports/page-trash";

// Public port of the module for the trash screen (BO-03.4). A page is archived when it is deleted, so nothing says
// whether it was live: a restored page is never published again by itself. One that had been published comes back
// hidden, with its published content kept; one that never was comes back as a draft. Publishing it again goes
// through the usual publication (title required, versions).
export function pageTrashBin({ store, auditLog }: { store: PageTrash; auditLog: AuditLog }): TrashBin {
  return new SingleKindTrashBin({
    kind: "page",
    // `page.restored` already names the restoration of a version.
    action: "page.restored_from_trash",
    auditModule: "pages",
    store,
    auditLog,
    describe: (page) => ({ name: page.draft.title || page.slug, detail: `/${page.slug}` }),
    mustComeBackHidden: async (page) => page.published !== null,
  });
}
