import type { TrashStore } from "@/shared/kernel/trash-bin";
import type { Campaign } from "../application/campaign";

// Campaigns in logical deletion, and their restoration (BO-03.4). `asHidden` comes back disabled.
export type CampaignTrash = TrashStore<Campaign>;
