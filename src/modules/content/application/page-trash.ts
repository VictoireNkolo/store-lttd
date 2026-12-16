import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { Page, PageStatus } from "./page";
import type { PageTrash } from "../ports/page-trash";

// Status of a page taken out of the trash (BO-03.4, decision of 16 Dec 2026): the one it had before its deletion. A
// page that was live but has no published content any more comes back hidden. A page deleted before the status was
// kept falls back to the former rule: hidden if it had been published, otherwise a draft.
export function restoredPageStatus(page: Pick<Page, "statusBeforeDeletion" | "published">, asHidden: boolean): PageStatus {
  if (asHidden) return "hidden";
  return page.statusBeforeDeletion ?? (page.published !== null ? "hidden" : "draft");
}

function mustComeBackHidden(page: Page): boolean {
  if (page.statusBeforeDeletion === undefined) return page.published !== null;
  return page.statusBeforeDeletion === "published" && page.published === null;
}

// Public port of the module for the trash screen (BO-03.4).
export function pageTrashBin({ store, auditLog }: { store: PageTrash; auditLog: AuditLog }): TrashBin {
  return new SingleKindTrashBin({
    kind: "page",
    // `page.restored` already names the restoration of a version.
    action: "page.restored_from_trash",
    auditModule: "pages",
    store,
    auditLog,
    describe: (page) => ({ name: page.draft.title || page.slug, detail: `/${page.slug}` }),
    mustComeBackHidden: async (page) => mustComeBackHidden(page),
  });
}
