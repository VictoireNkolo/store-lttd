import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { Page } from "../application/page";

// Pages in logical deletion, and their restoration (BO-03.4). Deleting a page archives it and keeps its previous status
// (`statusBeforeDeletion`): restoring brings it back with that status (`restoredPageStatus`), or hidden with `asHidden`.
export type PageTrash = TrashStore<Page>;
