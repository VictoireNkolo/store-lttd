import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { Partner } from "../application/partner";

// Partners in logical deletion, and their restoration (BO-03.4). `asHidden` comes back hidden.
export type PartnerTrash = TrashStore<Partner>;
