import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { aCampaignDraft, InMemoryCampaignRepository } from "../testing/in-memory-campaigns";
import { hasNoTargetLeft } from "./campaign";
import { RemoveDeletedCatalogItems } from "./campaign-references";

describe("RemoveDeletedCatalogItems (BO-05 §7: deleted catalog items leave the campaigns)", () => {
  let campaigns: InMemoryCampaignRepository;
  let auditLog: InMemoryAuditLog;
  let service: RemoveDeletedCatalogItems;

  beforeEach(() => {
    campaigns = new InMemoryCampaignRepository();
    auditLog = new InMemoryAuditLog();
    service = new RemoveDeletedCatalogItems({ store: campaigns, auditLog });
  });

  it("removes the identifiers from the targets, the exclusions and the fixed prices, and keeps the others", async () => {
    const byProducts = campaigns.given(aCampaignDraft({ slug: "a", scope: "products", targetIds: ["p1", "p2"], excludedProductIds: [] }));
    const fixed = campaigns.given(aCampaignDraft({ slug: "b", discountType: "fixedPrice", scope: "variants", targetIds: ["v1", "v2"], fixedPrices: { v1: 9000, v2: 8000 } }));
    const excluding = campaigns.given(aCampaignDraft({ slug: "c", scope: "all", excludedProductIds: ["p1", "p3"] }));

    const result = await service.removeDeletedItems({ itemIds: ["p1", "v1"], actorId: null });

    expect(result).toEqual({ cleanedCampaigns: 3 });
    expect(campaigns.campaigns.get(byProducts)?.targetIds).toEqual(["p2"]);
    expect(campaigns.campaigns.get(fixed)).toMatchObject({ targetIds: ["v2"], fixedPrices: { v2: 8000 } });
    expect(campaigns.campaigns.get(excluding)?.excludedProductIds).toEqual(["p3"]);
  });

  it("records one journal entry per affected campaign, with what it named before and after", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "categories", targetIds: ["cat1", "cat2"] }));
    campaigns.given(aCampaignDraft({ slug: "untouched", scope: "brands", targetIds: ["brand1"] }));

    await service.removeDeletedItems({ itemIds: ["cat1"], actorId: "u1" });

    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]).toMatchObject({
      userId: "u1",
      action: "campaign.deletedTargetsRemoved",
      module: "campaigns",
      entityType: "Campaign",
      entityId: id,
      before: { targetIds: ["cat1", "cat2"], excludedProductIds: [], fixedPrices: {} },
      after: { targetIds: ["cat2"], excludedProductIds: [], fixedPrices: {} },
    });
  });

  it("also cleans a campaign in the trash, which could be restored", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "series", targetIds: ["s1"] }));
    await campaigns.softDelete(id);

    expect(await service.removeDeletedItems({ itemIds: ["s1"], actorId: null })).toEqual({ cleanedCampaigns: 1 });
    expect(campaigns.campaigns.get(id)?.targetIds).toEqual([]);
  });

  it("keeps a campaign left without any target, enabled, and flags it (« Cibles supprimées »)", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "products", targetIds: ["p1"], enabled: true }));

    await service.removeDeletedItems({ itemIds: ["p1"], actorId: null });

    const campaign = campaigns.campaigns.get(id);
    expect(campaign?.enabled).toBe(true);
    expect(campaign && hasNoTargetLeft(campaign)).toBe(true);
  });

  it("does nothing, and records nothing, when no campaign names the items", async () => {
    campaigns.given(aCampaignDraft({ scope: "products", targetIds: ["p1"] }));

    expect(await service.removeDeletedItems({ itemIds: ["other"], actorId: null })).toEqual({ cleanedCampaigns: 0 });
    expect(await service.removeDeletedItems({ itemIds: [], actorId: null })).toEqual({ cleanedCampaigns: 0 });
    expect(auditLog.entries).toHaveLength(0);
  });
});

describe("hasNoTargetLeft", () => {
  it("is true when a targeted campaign has no target, or a fixed-price campaign no price, and false otherwise", () => {
    expect(hasNoTargetLeft(aCampaignDraft({ scope: "all" }))).toBe(false);
    expect(hasNoTargetLeft(aCampaignDraft({ scope: "products", targetIds: ["p1"] }))).toBe(false);
    expect(hasNoTargetLeft(aCampaignDraft({ scope: "products", targetIds: [] }))).toBe(true);
    expect(hasNoTargetLeft(aCampaignDraft({ scope: "all", discountType: "fixedPrice", fixedPrices: {} }))).toBe(true);
    expect(hasNoTargetLeft(aCampaignDraft({ scope: "all", discountType: "fixedPrice", fixedPrices: { p1: 5000 } }))).toBe(false);
  });
});
