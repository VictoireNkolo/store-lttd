import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { DeliveryZone } from "../application/delivery";

// Delivery zones in logical deletion, and their restoration (BO-03.4). `asHidden` comes back hidden.
export type DeliveryTrash = TrashStore<DeliveryZone>;
