import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { Ambassador } from "../application/ambassador";

// Ambassadors in logical deletion, and their restoration (BO-03.4). `asHidden` comes back hidden.
export type AmbassadorTrash = TrashStore<Ambassador>;
