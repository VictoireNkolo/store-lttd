import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { SingleKindTrashBin, type TrashBin } from "@/shared/kernel/trash-bin";
import type { CampaignTrash } from "../ports/campaign-trash";
import { campaignContentIssues } from "./campaign-admin";

type Dependencies = { store: CampaignTrash; auditLog: AuditLog } & Parameters<typeof campaignContentIssues>[0];

// Public port of the module for the trash screen (BO-03.4). A campaign that was enabled comes back disabled when it
// no longer passes what the campaign form checks (period, values, targets, banners and fixed prices): it must never
// start discounting prices again by itself.
export function campaignTrashBin({ store, auditLog, media, catalog }: Dependencies): TrashBin {
  return new SingleKindTrashBin({
    kind: "campaign",
    auditModule: "campaigns",
    store,
    auditLog,
    describe: (campaign) => ({ name: campaign.name, detail: campaign.slug }),
    mustComeBackHidden: async (campaign) => campaign.enabled && (await campaignContentIssues({ media, catalog }, campaign)).length > 0,
  });
}
