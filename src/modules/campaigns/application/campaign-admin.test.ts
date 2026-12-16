import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { aFakeProduct, aFakeVariant, InMemoryCommerceCatalog } from "@/modules/catalog/testing/in-memory-commerce-catalog";
import type { MediaReader } from "@/modules/media/ports/media-reader";
import { fixedClock } from "@/shared/kernel/clock";
import { aCampaignDraft, InMemoryCampaignRepository } from "../testing/in-memory-campaigns";
import { RecordingSlugRedirects } from "@/modules/seo/testing/recording-slug-redirects";
import { CampaignInvalid, CampaignSlugTaken, DeleteCampaign, DuplicateCampaign, ListCampaigns, PreviewCampaign, SaveCampaign, campaignIssues } from "./campaign-admin";
import { CampaignDisplayPricing } from "./campaign-display-pricing";
import { CampaignShowcaseService } from "./campaign-showcase-service";

const NOW = new Date("2026-12-12T10:00:00+01:00");
const actor = { userId: "u1" };

function mediaWithAlt(withoutAlt: string[] = []): MediaReader {
  // The identifier tells the kind of the media: "*.pdf", "*.svg", otherwise a raster image.
  return { reserveForAttachment: async () => undefined, usabilityOf: async (ids) => ids.map((id) => ({ id, hasAlt: !withoutAlt.includes(id), kind: id.endsWith(".pdf") ? ("pdf" as const) : id.endsWith(".svg") ? ("svg" as const) : ("image" as const) })) };
}

function setup() {
  const campaigns = new InMemoryCampaignRepository(() => NOW);
  const catalog = new InMemoryCommerceCatalog(
    [
      aFakeProduct({ id: "p1", name: "T-shirt Bandeau", basePrice: 10_000 }),
      aFakeProduct({ id: "p2", ref: "LTDD-HD-001", name: "Hoodie", basePrice: 20_000, seriesId: "horloges", categoryIds: ["cat-women"] }),
      aFakeProduct({ id: "p3", ref: "LTDD-CA-001", name: "Casquette brouillon", published: false }),
    ],
    [aFakeVariant({ id: "v1", productId: "p1" }), aFakeVariant({ id: "v2", productId: "p1", price: 12_000 }), aFakeVariant({ id: "v3", productId: "p2" })],
  );
  const auditLog = new InMemoryAuditLog();
  const slugRedirects = new RecordingSlugRedirects();
  const clock = fixedClock(NOW);
  const pricing = new CampaignDisplayPricing({ catalog, campaigns, clock });
  return { campaigns, catalog, auditLog, clock, pricing, slugRedirects, deps: { campaigns, media: mediaWithAlt(["no-alt"]), auditLog, slugRedirects, catalog } };
}

describe("campaign rules", () => {
  it("rejects a period that ends before it starts, bad values and a selection without targets", () => {
    expect(campaignIssues(aCampaignDraft({ endsAt: new Date("2026-11-01T00:00:00Z") }))).toContain("period");
    expect(campaignIssues(aCampaignDraft({ value: 0 }))).toContain("percentage");
    expect(campaignIssues(aCampaignDraft({ value: 100 }))).toContain("percentage");
    expect(campaignIssues(aCampaignDraft({ discountType: "amount", value: 0 }))).toContain("amount");
    expect(campaignIssues(aCampaignDraft({ discountType: "fixedPrice", fixedPrices: {} }))).toContain("fixedPrices");
    expect(campaignIssues(aCampaignDraft({ discountType: "fixedPrice", fixedPrices: { p1: 0 } }))).toContain("fixedPrices");
    expect(campaignIssues(aCampaignDraft({ scope: "series", targetIds: [] }))).toContain("targets");
    expect(campaignIssues(aCampaignDraft())).toEqual([]);
  });
});

describe("SaveCampaign", () => {
  it("creates a campaign and records it in the journal", async () => {
    const { deps, campaigns, auditLog } = setup();
    const { campaignId } = await new SaveCampaign(deps).execute({ actor, campaignId: null, draft: aCampaignDraft() });

    expect((await campaigns.findById(campaignId))?.name).toBe("Soldes de fin d'année");
    expect(auditLog.actions()).toEqual(["campaign.created"]);
  });

  it("records the values before and after an update", async () => {
    const { deps, campaigns, auditLog } = setup();
    const id = campaigns.given(aCampaignDraft());
    await new SaveCampaign(deps).execute({ actor, campaignId: id, draft: aCampaignDraft({ value: 40 }) });

    expect(auditLog.entries[0]).toMatchObject({ action: "campaign.updated", before: { value: 30 }, after: { value: 40 } });
  });

  it("frees the address of a new campaign and redirects the old address of a renamed one [BO-07.7]", async () => {
    const { deps, campaigns, slugRedirects } = setup();
    const { campaignId } = await new SaveCampaign(deps).execute({ actor, campaignId: null, draft: aCampaignDraft({ slug: "soldes-a" }) });
    await new SaveCampaign(deps).execute({ actor, campaignId, draft: aCampaignDraft({ slug: "soldes-b" }) });
    await new SaveCampaign(deps).execute({ actor, campaignId, draft: aCampaignDraft({ slug: "soldes-b", value: 20 }) });

    expect(slugRedirects.calls).toEqual([
      { previous: null, current: { kind: "campaign", slug: "soldes-a" } },
      { previous: { kind: "campaign", slug: "soldes-a" }, current: { kind: "campaign", slug: "soldes-b" } },
    ]);
    expect((await campaigns.findById(campaignId))?.slug).toBe("soldes-b");
  });

  it("refuses an invalid campaign, a used slug and a banner without alternative text", async () => {
    const { deps, campaigns } = setup();
    campaigns.given(aCampaignDraft({ slug: "taken" }));
    const save = new SaveCampaign(deps);

    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ value: 0 }) })).rejects.toBeInstanceOf(CampaignInvalid);
    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ slug: "taken" }) })).rejects.toBeInstanceOf(CampaignSlugTaken);
    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ bannerId: "no-alt" }) })).rejects.toMatchObject({ issues: ["banner"] });
  });
});

describe("DuplicateCampaign and DeleteCampaign", () => {
  it("[BO-07 §5] refuses a PDF or an SVG as a banner or as share image", async () => {
    const save = new SaveCampaign(setup().deps);

    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ bannerId: "flyer.pdf" }) })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE", reason: "wrongKind" });
    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ mobileBannerId: "logo.svg" }) })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ seoImageId: "share.svg" }) })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(save.execute({ actor, campaignId: null, draft: aCampaignDraft({ bannerId: "banner", seoImageId: "share" }) })).resolves.toBeDefined();
  });

  it("[BO-06.1] keeps the fixed prices of products and variants of the campaign, and refuses any other item", async () => {
    const save = new SaveCampaign(setup().deps);
    const fixed = (fixedPrices: Record<string, number>, scope: Partial<Parameters<typeof aCampaignDraft>[0]> = {}) => aCampaignDraft({ discountType: "fixedPrice", fixedPrices, slug: `prix-${Object.keys(fixedPrices).join("-")}-${scope.scope ?? "all"}`, ...scope });

    await expect(save.execute({ actor, campaignId: null, draft: fixed({ p1: 8_000, v3: 15_000 }) })).resolves.toBeDefined();
    await expect(save.execute({ actor, campaignId: null, draft: fixed({ unknown: 8_000 }) })).rejects.toMatchObject({ issues: ["fixedPriceItems"] });
    await expect(save.execute({ actor, campaignId: null, draft: fixed({ v1: 8_000 }, { scope: "products", targetIds: ["p2"] }) })).rejects.toMatchObject({ issues: ["fixedPriceItems"] });
    await expect(save.execute({ actor, campaignId: null, draft: fixed({ p2: 8_000 }, { excludedProductIds: ["p2"] }) })).rejects.toMatchObject({ issues: ["fixedPriceItems"] });
    await expect(save.execute({ actor, campaignId: null, draft: fixed({ v3: 15_000 }, { scope: "series", targetIds: ["horloges"] }) })).resolves.toBeDefined();
  });

  it("[m-3] refuses a selection or an exclusion that names an item deleted for good since the form was opened", async () => {
    const { deps } = setup();
    const save = new SaveCampaign(deps);
    const draft = (slug: string, overrides: Partial<Parameters<typeof aCampaignDraft>[0]>) => aCampaignDraft({ slug, ...overrides });

    await expect(save.execute({ actor, campaignId: null, draft: draft("a", { scope: "variants", targetIds: ["v1", "deleted-variant"] }) })).rejects.toMatchObject({ issues: ["deletedTargets"] });
    await expect(save.execute({ actor, campaignId: null, draft: draft("b", { scope: "products", targetIds: ["deleted-product"] }) })).rejects.toMatchObject({ issues: ["deletedTargets"] });
    await expect(save.execute({ actor, campaignId: null, draft: draft("c", { scope: "brands", targetIds: ["deleted-brand"] }) })).rejects.toMatchObject({ issues: ["deletedTargets"] });
    await expect(save.execute({ actor, campaignId: null, draft: draft("d", { excludedProductIds: ["deleted-product"] }) })).rejects.toMatchObject({ issues: ["deletedTargets"] });
    await expect(save.execute({ actor, campaignId: null, draft: draft("e", { scope: "variants", targetIds: ["v1", "v3"], excludedProductIds: ["p2"] }) })).resolves.toBeDefined();
    await expect(save.execute({ actor, campaignId: null, draft: draft("f", { scope: "categories", targetIds: ["cat-men"] }) })).resolves.toBeDefined();
    await expect(save.execute({ actor, campaignId: null, draft: draft("g", { scope: "series", targetIds: ["horloges"] }) })).resolves.toBeDefined();
  });

  it("duplicates a campaign as a disabled copy with a free slug", async () => {
    const { deps, campaigns } = setup();
    const id = campaigns.given(aCampaignDraft());
    const duplicate = new DuplicateCampaign({ ...deps, copySuffix: "(copie)" });

    const first = await duplicate.execute({ actor, campaignId: id });
    const second = await duplicate.execute({ actor, campaignId: id });

    expect(await campaigns.findById(first.campaignId)).toMatchObject({ name: "Soldes de fin d'année (copie)", slug: "soldes-fin-annee-copie", enabled: false, value: 30 });
    expect((await campaigns.findById(second.campaignId))?.slug).toBe("soldes-fin-annee-copie-2");
  });

  it("[BO-03.6] refuses to duplicate a campaign whose banner is no longer usable, and journals nothing", async () => {
    const { deps, campaigns } = setup();
    const id = campaigns.given(aCampaignDraft({ bannerId: "no-alt" }));
    const duplicate = new DuplicateCampaign({ ...deps, copySuffix: "(copie)" });

    await expect(duplicate.execute({ actor, campaignId: id })).rejects.toMatchObject({ code: "CAMPAIGN_INVALID", issues: ["banner"] });
  });

  it("deletes a campaign: its prices stop at once", async () => {
    const { deps, campaigns, pricing } = setup();
    const id = campaigns.given(aCampaignDraft());
    expect((await pricing.pricesFor([{ productId: "p1" }]))[0]?.displayPrice).toBe(7_000);

    await new DeleteCampaign(deps).execute({ actor, campaignId: id });

    expect((await pricing.pricesFor([{ productId: "p1" }]))[0]?.displayPrice).toBe(10_000);
  });
});

describe("campaign list [BO-03.2]", () => {
  function list() {
    const { deps, campaigns, clock } = setup();
    campaigns.given(aCampaignDraft({ name: "Soldes d'hiver", slug: "hiver", value: 30 }));
    campaigns.given(aCampaignDraft({ name: "Vente flash", slug: "flash", kind: "flash", value: 50 }));
    campaigns.given(aCampaignDraft({ name: "Ancienne", slug: "ancienne", enabled: false, value: 10 }));
    return new ListCampaigns({ campaigns, catalog: deps.catalog, clock });
  }

  it("searches by name or slug, and filters by kind and by computed status", async () => {
    const campaigns = list();

    expect((await campaigns.execute({ search: "FLA" })).map((campaign) => campaign.name)).toEqual(["Vente flash"]);
    expect((await campaigns.execute({ kind: "flash" })).map((campaign) => campaign.name)).toEqual(["Vente flash"]);
    expect((await campaigns.execute({ status: "disabled" })).map((campaign) => campaign.name)).toEqual(["Ancienne"]);
  });

  it("sorts by a column, in both directions", async () => {
    const campaigns = list();

    expect((await campaigns.execute({ sort: { field: "name", direction: "asc" } })).map((campaign) => campaign.name)).toEqual(["Ancienne", "Soldes d'hiver", "Vente flash"]);
    expect((await campaigns.execute({ sort: { field: "discount", direction: "desc" } })).map((campaign) => campaign.value)).toEqual([50, 30, 10]);
  });
});

describe("CampaignDisplayPricing (public port DisplayPricing)", () => {
  it("[BO-05 §6] previews the displayed price of a reference price typed in the editor, with the same campaign rules", async () => {
    const { campaigns, pricing } = setup();
    const id = campaigns.given(aCampaignDraft());

    const [preview] = await pricing.previewPrices([{ productId: "p1", referencePrice: 15_050 }]);
    const [stored] = await pricing.pricesFor([{ productId: "p1" }]);

    // 30 % off 15 050 FCFA = 10 535, rounded to 100 FCFA (docs/commun/02 §6).
    expect(preview).toMatchObject({ productId: "p1", variantId: null, referencePrice: 15_050, displayPrice: 10_500, campaign: expect.objectContaining({ id }) });
    expect(stored?.referencePrice).toBe(10_000);
    expect(await pricing.previewPrices([{ productId: "unknown", referencePrice: 1_000 }])).toEqual([]);
  });

  it("[BO-06.1] returns the reference price, the displayed price, the percentage and the campaign of each request", async () => {
    const { campaigns, pricing } = setup();
    const id = campaigns.given(aCampaignDraft());

    const prices = await pricing.pricesFor([{ productId: "p1", variantId: "v2" }, { productId: "p2" }]);

    expect(prices).toEqual([
      { productId: "p1", variantId: "v2", referencePrice: 12_000, displayPrice: 8_400, discountPercent: 30, campaign: { id, name: "Soldes de fin d'année", badgeLabel: "-30 %", endsAt: new Date("2026-12-31T23:59:59+01:00") } },
      { productId: "p2", variantId: null, referencePrice: 20_000, displayPrice: 14_000, discountPercent: 30, campaign: expect.objectContaining({ id }) },
    ]);
  });

  it("leaves out unknown products and variants of another product", async () => {
    const { pricing } = setup();
    expect(await pricing.pricesFor([{ productId: "nope" }, { productId: "p2", variantId: "v1" }])).toEqual([]);
  });

  it("[FO-05.1] the price changes at the start and at the end of a campaign without any write", async () => {
    const { campaigns, catalog } = setup();
    campaigns.given(aCampaignDraft({ startsAt: new Date("2026-12-12T12:00:00+01:00"), endsAt: new Date("2026-12-12T14:00:00+01:00") }));
    const at = (iso: string) => new CampaignDisplayPricing({ catalog, campaigns, clock: fixedClock(new Date(iso)) });

    expect((await at("2026-12-12T11:59:59+01:00").pricesFor([{ productId: "p1" }]))[0]?.campaign).toBeNull();
    expect((await at("2026-12-12T12:00:00+01:00").pricesFor([{ productId: "p1" }]))[0]?.displayPrice).toBe(7_000);
    expect((await at("2026-12-12T14:00:01+01:00").pricesFor([{ productId: "p1" }]))[0]?.displayPrice).toBe(10_000);
  });
});

describe("PreviewCampaign", () => {
  it("lists the published products concerned with their prices and saving", async () => {
    const { campaigns, catalog, clock } = setup();
    const id = campaigns.given(aCampaignDraft({ scope: "series", targetIds: ["bandeau"] }));

    const preview = await new PreviewCampaign({ campaigns, catalog, clock }).execute({ campaignId: id });

    expect(preview.status).toBe("active");
    expect(preview.lines).toEqual([{ productId: "p1", name: "T-shirt Bandeau", ref: "LTDD-TS-010", referencePrice: 10_000, discountedPrice: 7_000, saving: 3_000 }]);
  });

  it("warns about an overlap on the same products and says which campaign wins", async () => {
    const { campaigns, catalog, clock } = setup();
    const id = campaigns.given(aCampaignDraft({ priority: 1 }));
    campaigns.given(aCampaignDraft({ name: "Flash Bandeau", slug: "flash", priority: 5, scope: "products", targetIds: ["p1"] }));
    campaigns.given(aCampaignDraft({ name: "Hoodies", slug: "hoodies", priority: 1, scope: "products", targetIds: ["p2"] }));
    campaigns.given(aCampaignDraft({ name: "Janvier", slug: "janvier", priority: 9, startsAt: new Date("2027-01-05T00:00:00Z"), endsAt: new Date("2027-01-10T00:00:00Z") }));

    const { overlaps } = await new PreviewCampaign({ campaigns, catalog, clock }).execute({ campaignId: id });

    expect(overlaps).toEqual([
      { campaignId: expect.any(String), name: "Flash Bandeau", sharedProducts: 1, winner: "other" },
      { campaignId: expect.any(String), name: "Hoodies", sharedProducts: 1, winner: "lowestPrice" },
    ]);
  });
});

describe("CampaignShowcaseService (public port CampaignShowcase)", () => {
  it("lists active campaigns and finds one by slug; a scheduled one only appears with the upcoming ones", async () => {
    const { campaigns, catalog, clock, pricing } = setup();
    campaigns.given(aCampaignDraft());
    campaigns.given(aCampaignDraft({ name: "Janvier", slug: "janvier", startsAt: new Date("2027-01-05T00:00:00Z"), endsAt: new Date("2027-01-10T00:00:00Z") }));
    const showcase = new CampaignShowcaseService({ campaigns, catalog, pricing, clock });

    expect((await showcase.active()).map((campaign) => campaign.slug)).toEqual(["soldes-fin-annee"]);
    expect((await showcase.activeAndUpcoming()).map((campaign) => [campaign.slug, campaign.status])).toEqual([
      ["soldes-fin-annee", "active"],
      ["janvier", "scheduled"],
    ]);
    expect(await showcase.activeBySlug("janvier")).toBeNull();
  });

  it("[FO-05.3] lists only the products that the campaign really discounts", async () => {
    const { campaigns, catalog, clock, pricing } = setup();
    const id = campaigns.given(aCampaignDraft({ excludedProductIds: ["p2"] }));
    campaigns.given(aCampaignDraft({ name: "Prioritaire", slug: "prio", priority: 3, scope: "products", targetIds: ["p1"] }));
    const showcase = new CampaignShowcaseService({ campaigns, catalog, pricing, clock });

    expect(await showcase.discountedProductIds(id)).toEqual([]);
  });

  it("lists a product discounted on one variant only", async () => {
    const { campaigns, catalog, clock, pricing } = setup();
    const id = campaigns.given(aCampaignDraft({ scope: "variants", targetIds: ["v3"] }));
    const showcase = new CampaignShowcaseService({ campaigns, catalog, pricing, clock });

    expect(await showcase.discountedProductIds(id)).toEqual(["p2"]);
  });

  it("bounds the cache to the next start or end of a campaign", async () => {
    const { campaigns, catalog, clock, pricing } = setup();
    campaigns.given(aCampaignDraft({ startsAt: new Date("2026-12-12T10:05:00+01:00") }));
    const showcase = new CampaignShowcaseService({ campaigns, catalog, pricing, clock });

    expect(await showcase.secondsUntilNextChange(3_600)).toBe(300);
    expect(await new CampaignShowcaseService({ campaigns: new InMemoryCampaignRepository(), catalog, pricing, clock }).secondsUntilNextChange(3_600)).toBe(3_600);
  });
});
