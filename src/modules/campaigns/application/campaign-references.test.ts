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

    expect(result).toEqual({ cleanedCampaigns: 3, deactivatedCampaigns: 0 });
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

    expect(await service.removeDeletedItems({ itemIds: ["s1"], actorId: null })).toEqual({ cleanedCampaigns: 1, deactivatedCampaigns: 1 });
    expect(campaigns.campaigns.get(id)?.targetIds).toEqual([]);
  });

  it("[BO-05 §7] deactivates an enabled campaign left without any target, and journals it with the reason « Cibles supprimées »", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "products", targetIds: ["p1"], enabled: true }));

    const result = await service.removeDeletedItems({ itemIds: ["p1"], actorId: "u1" });

    const campaign = campaigns.campaigns.get(id);
    expect(result).toEqual({ cleanedCampaigns: 1, deactivatedCampaigns: 1 });
    expect(campaign?.enabled).toBe(false);
    expect(campaign && hasNoTargetLeft(campaign)).toBe(true);
    expect(auditLog.entries.map((entry) => entry.action)).toEqual(["campaign.deletedTargetsRemoved", "campaign.deactivatedTargetsDeleted"]);
    expect(auditLog.entries[1]).toMatchObject({
      userId: "u1",
      module: "campaigns",
      entityType: "Campaign",
      entityId: id,
      before: { enabled: true },
      after: { enabled: false, reason: "targetsDeleted" },
    });
  });

  it("[BO-05 §7] deactivates a fixed-price campaign that lost its last fixed price", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "all", discountType: "fixedPrice", fixedPrices: { v1: 9000 } }));

    expect(await service.removeDeletedItems({ itemIds: ["v1"], actorId: null })).toEqual({ cleanedCampaigns: 1, deactivatedCampaigns: 1 });
    expect(campaigns.campaigns.get(id)?.enabled).toBe(false);
  });

  it("keeps enabled a campaign that still has a target, a campaign on the whole catalog losing an exclusion, and journals no deactivation", async () => {
    const kept = campaigns.given(aCampaignDraft({ slug: "a", scope: "products", targetIds: ["p1", "p2"] }));
    const whole = campaigns.given(aCampaignDraft({ slug: "b", scope: "all", excludedProductIds: ["p1"] }));

    expect(await service.removeDeletedItems({ itemIds: ["p1"], actorId: null })).toEqual({ cleanedCampaigns: 2, deactivatedCampaigns: 0 });
    expect(campaigns.campaigns.get(kept)?.enabled).toBe(true);
    expect(campaigns.campaigns.get(whole)?.enabled).toBe(true);
    expect(auditLog.entries.map((entry) => entry.action)).not.toContain("campaign.deactivatedTargetsDeleted");
  });

  it("[BO-05 §7] does not deactivate a campaign that a concurrent save gave a live target meanwhile", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "products", targetIds: ["p1"] }));
    const removeReferences = campaigns.removeReferences.bind(campaigns);
    campaigns.removeReferences = async (itemIds) => {
      await removeReferences(itemIds);
      const saved = campaigns.campaigns.get(id);
      if (saved) saved.targetIds = ["p9"];
    };

    expect(await service.removeDeletedItems({ itemIds: ["p1"], actorId: null })).toEqual({ cleanedCampaigns: 1, deactivatedCampaigns: 0 });
    expect(campaigns.campaigns.get(id)?.enabled).toBe(true);
    expect(auditLog.actions()).toEqual(["campaign.deletedTargetsRemoved"]);
  });

  it("does not journal a deactivation for a campaign that was already disabled", async () => {
    const id = campaigns.given(aCampaignDraft({ scope: "products", targetIds: ["p1"], enabled: false }));

    expect(await service.removeDeletedItems({ itemIds: ["p1"], actorId: null })).toEqual({ cleanedCampaigns: 1, deactivatedCampaigns: 0 });
    expect(campaigns.campaigns.get(id)?.enabled).toBe(false);
    expect(auditLog.actions()).toEqual(["campaign.deletedTargetsRemoved"]);
  });

  it("does nothing, and records nothing, when no campaign names the items", async () => {
    campaigns.given(aCampaignDraft({ scope: "products", targetIds: ["p1"] }));

    expect(await service.removeDeletedItems({ itemIds: ["other"], actorId: null })).toEqual({ cleanedCampaigns: 0, deactivatedCampaigns: 0 });
    expect(await service.removeDeletedItems({ itemIds: [], actorId: null })).toEqual({ cleanedCampaigns: 0, deactivatedCampaigns: 0 });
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
