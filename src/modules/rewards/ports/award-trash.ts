import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { Award } from "../application/award";

// Awards in logical deletion, and their restoration (BO-03.4). `asHidden` comes back hidden.
export type AwardTrash = TrashStore<Award>;
