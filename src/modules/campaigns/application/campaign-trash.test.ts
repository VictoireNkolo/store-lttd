import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { aFakeProduct, aFakeVariant, InMemoryCommerceCatalog } from "@/modules/catalog/testing/in-memory-commerce-catalog";
import type { MediaReader } from "@/modules/media/ports/media-reader";
import { aCampaignDraft, InMemoryCampaignRepository } from "../testing/in-memory-campaigns";
import { campaignTrashBin } from "./campaign-trash";

const NOW = new Date("2026-12-12T10:00:00+01:00");
const actor = { userId: "u1" };

function setup() {
  const campaigns = new InMemoryCampaignRepository(() => NOW);
  const auditLog = new InMemoryAuditLog();
  const media: MediaReader = { reserveForAttachment: async () => undefined, usabilityOf: async (ids) => ids.map((id) => ({ id, hasAlt: id !== "no-alt", kind: "image" as const })) };
  const catalog = new InMemoryCommerceCatalog([aFakeProduct({ id: "p1", name: "T-shirt Bandeau", basePrice: 10_000 })], [aFakeVariant({ id: "v1", productId: "p1" })]);
  const bin = campaignTrashBin({ store: campaigns, auditLog, media, catalog });
  return { campaigns, auditLog, bin };
}

describe("campaign trash", () => {
  it("[BO-03.4] lists the deleted campaigns with their address, not the live ones", async () => {
    const { campaigns, bin } = setup();
    const gone = campaigns.given(aCampaignDraft({ name: "Flash", slug: "flash" }));
    campaigns.given(aCampaignDraft({ name: "Vivante", slug: "vivante" }));
    await campaigns.softDelete(gone);

    expect(await bin.list()).toEqual([{ kind: "campaign", id: gone, name: "Flash", detail: "flash", deletedAt: NOW }]);
  });

  it("[BO-03.4] restores a campaign as it was, and journals it", async () => {
    const { campaigns, auditLog, bin } = setup();
    const id = campaigns.given(aCampaignDraft());
    await campaigns.softDelete(id);

    expect(await bin.restore(actor, "campaign", id)).toEqual({ name: "Soldes de fin d'année", hidden: false });

    expect(await campaigns.findById(id)).toMatchObject({ enabled: true });
    expect(auditLog.entries[0]).toMatchObject({ action: "campaign.restored", module: "campaigns", entityType: "campaign", entityId: id });
  });

  it("[BO-03.4] brings back disabled an enabled campaign that no longer passes the form checks", async () => {
    const { campaigns, bin } = setup();
    const id = campaigns.given(aCampaignDraft({ bannerId: "no-alt" }));
    await campaigns.softDelete(id);

    expect(await bin.restore(actor, "campaign", id)).toMatchObject({ hidden: true });

    expect(await campaigns.findById(id)).toMatchObject({ enabled: false });
  });

  it("[BO-03.4] leaves a disabled campaign disabled, whatever its checks", async () => {
    const { campaigns, bin } = setup();
    const id = campaigns.given(aCampaignDraft({ enabled: false, value: 0 }));
    await campaigns.softDelete(id);

    expect(await bin.restore(actor, "campaign", id)).toMatchObject({ hidden: false });
    expect(await campaigns.findById(id)).toMatchObject({ enabled: false });
  });

  it("refuses a campaign that is not in the trash", async () => {
    const { campaigns, bin } = setup();
    const alive = campaigns.given(aCampaignDraft());

    await expect(bin.restore(actor, "campaign", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(bin.restore(actor, "campaign", "unknown")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
