import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { Page } from "../application/page";

// Pages in logical deletion, and their restoration (BO-03.4). Deleting a page archives it, and its previous status is
// not kept: `asHidden` brings it back hidden, otherwise it comes back as a draft.
export type PageTrash = TrashStore<Page>;
