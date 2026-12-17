import { beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/shared/kernel/clock";
import { NO_WORN_BY } from "../ports/worn-by";
import { FakePricing, fakeMedia, indexEntry, InMemoryStorefrontQueries } from "../testing/in-memory-storefront";
import { StorefrontCatalog, type FeaturedConfig } from "./storefront-catalog";
import { EMPTY_FILTERS } from "./store-query";
import type { StoreQuery } from "./storefront-types";

const QUERY: StoreQuery = { ...EMPTY_FILTERS, search: "", sort: null, page: 1 };

describe("StorefrontCatalog", () => {
  let queries: InMemoryStorefrontQueries;
  let pricing: FakePricing;
  let featured: FeaturedConfig;
  let catalog: StorefrontCatalog;

  beforeEach(() => {
    queries = new InMemoryStorefrontQueries();
    pricing = new FakePricing();
    featured = { newDays: 30, itemCount: 4, };
    queries.entries = [indexEntry("tee"), indexEntry("hoodie", { addedAt: new Date("2026-06-01"), bestSeller: true })];
    catalog = new StorefrontCatalog({
      queries,
      pricing,
      media: fakeMedia,
      clock: fixedClock(new Date("2026-12-12T10:00:00Z")),
      lowStockThreshold: async () => 2,
      featured: async () => featured,
      wornBy: NO_WORN_BY,
    });
  });

  it("[FO-07 §8] lists the size guides of the size charts that have a table or a text, in their order", async () => {
    const guide = { columns: ["S"], rows: [{ label: "Poitrine", values: ["88"] }] };
    queries.sizeChartRecords = [
      { slug: "adult", name: "Adultes", guide, guideText: null },
      { slug: "one-size", name: "Taille unique", guide: null, guideText: null },
      { slug: "child", name: "Enfants", guide: { ...guide, rows: [] }, guideText: null },
      { slug: "text-only", name: "Comment mesurer", guide: null, guideText: { type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text: "Mesurez à plat." }] }] } },
    ];

    expect(await catalog.sizeGuides()).toEqual([
      { slug: "adult", name: "Adultes", guide, textHtml: "" },
      { slug: "text-only", name: "Comment mesurer", guide: null, textHtml: "<p>Mesurez à plat.</p>" },
    ]);
  });

  it("[FO-04 §2] gives the modal the size guide table and its sanitized free text", async () => {
    const guide = { columns: ["S"], rows: [{ label: "Poitrine", values: ["88"] }] };
    const guideText = { type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text: "Mesurez à plat." }] }] };
    queries.details.set("tee", { sizeChart: { sizes: ["S"], guide, guideText } });

    const product = await catalog.product("tee");

    expect(product?.sizeGuide).toEqual(guide);
    expect(product?.sizeGuideHtml).toBe("<p>Mesurez à plat.</p>");
  });

  it("[BO-03.5] builds the modal of a draft product with its displayed price, although the Store does not list it", async () => {
    queries.drafts.set("id-draft", indexEntry("draft"));
    pricing.discounts.set("id-draft", 20);

    const view = await catalog.previewProduct("id-draft");

    expect(view).toMatchObject({ id: "id-draft", slug: "draft", price: { displayPrice: 8_000, referencePrice: 10_000 }, availability: "available" });
    expect(await catalog.product("draft")).toBeNull();
    expect((await catalog.listing(QUERY)).items.map((card) => card.slug)).not.toContain("draft");
    expect(await catalog.previewProduct("unknown")).toBeNull();
  });

  it("[FO-04 §2] renders the rich description of the modal from the sanitized document only", async () => {
    queries.details.set("tee", {
      description: {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Coupe" }] },
          { type: "paragraph", content: [{ type: "text", text: "<script>x</script>", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] },
        ],
      },
    });

    expect((await catalog.product("tee"))?.descriptionHtml).toBe("<h3>Coupe</h3><p>&lt;script&gt;x&lt;/script&gt;</p>");
  });

  it("[FO-04.6] shows the same displayed price on the card and in the modal", async () => {
    pricing.discounts.set("id-tee", 30);

    const { items } = await catalog.listing(QUERY);
    const modal = await catalog.product("tee");

    const card = items.find((item) => item.slug === "tee");
    expect(card?.price).toEqual(modal?.price);
    expect(card?.price).toMatchObject({ referencePrice: 10_000, displayPrice: 7_000, discountPercent: 30, campaignBadge: "-30 %" });
  });

  it("[FO-03.1] filters and sorts on the displayed price, never on the reference price", async () => {
    pricing.discounts.set("id-hoodie", 50);

    const cheap = await catalog.listing({ ...QUERY, priceMax: 5_000 });
    const sorted = await catalog.listing({ ...QUERY, sort: "price-asc" });

    expect(cheap.items.map((item) => item.slug)).toEqual(["hoodie"]);
    expect(sorted.items.map((item) => item.slug)).toEqual(["hoodie", "tee"]);
  });

  it("[FO-03.1] filters on promotion and counts it", async () => {
    pricing.discounts.set("id-hoodie", 20);

    const listing = await catalog.listing({ ...QUERY, onSale: true });

    expect(listing.items.map((item) => item.slug)).toEqual(["hoodie"]);
    expect(listing.facets.onSale).toBe(1);
  });

  it("[FO-05 §page dédiée] restricts the Store listing, its counts and its price bounds to the products of a campaign page", async () => {
    queries.entries = [indexEntry("tee"), indexEntry("hoodie"), indexEntry("cap")];
    pricing.discounts.set("id-hoodie", 50);
    pricing.discounts.set("id-cap", 20);

    const listing = await catalog.listing({ ...QUERY, sort: "price-asc" }, { productIds: ["id-hoodie", "id-cap"] });

    expect(listing.items.map((item) => item.slug)).toEqual(["hoodie", "cap"]);
    expect(listing.total).toBe(2);
    expect(listing.facets.onSale).toBe(2);
    expect(listing.facets.priceBounds).toEqual({ min: 5_000, max: 8_000 });
  });

  it("[FO-05 §page dédiée] applies the visitor's filters inside the restriction, and an empty restriction lists nothing", async () => {
    queries.entries = [indexEntry("tee"), indexEntry("hoodie"), indexEntry("cap")];
    pricing.discounts.set("id-hoodie", 50);

    const cheap = await catalog.listing({ ...QUERY, priceMax: 9_000 }, { productIds: ["id-hoodie", "id-tee"] });
    const none = await catalog.listing(QUERY, { productIds: [] });

    expect(cheap.items.map((item) => item.slug)).toEqual(["hoodie"]);
    expect(none.total).toBe(0);
  });

  it("[FO-05 §page dédiée] offers no full-price best-seller when nothing of the campaign page matches", async () => {
    pricing.discounts.set("id-tee", 30);

    const listing = await catalog.listing({ ...QUERY, priceMax: 1 }, { productIds: ["id-tee"] });

    expect(listing.items).toHaveLength(0);
    expect(listing.suggestions).toEqual([]);
  });

  it("[FO-03.4] keeps only the products found by the search, best matches first", async () => {
    queries.hits = [{ id: "id-hoodie", score: 4 }, { id: "id-tee", score: 1 }];

    const listing = await catalog.listing({ ...QUERY, search: "hoodie" });

    expect(listing.sort).toBe("relevance");
    expect(listing.items.map((item) => item.slug)).toEqual(["hoodie", "tee"]);
  });

  it("[FO-03] offers best-sellers when nothing matches", async () => {
    const listing = await catalog.listing({ ...QUERY, priceMax: 1 });

    expect(listing.items).toHaveLength(0);
    expect(listing.suggestions.map((item) => item.slug)).toEqual(["hoodie"]);
  });

  it("[FO-03.5] gives a card its image, series, price and badges", async () => {
    const [card] = (await catalog.listing(QUERY)).items;

    expect(card).toMatchObject({ slug: "tee", badges: ["new"], image: { id: "media-tee" } });
  });

  it("[FO-04.2] flags last pieces and sold-out sizes per variant, with the stock as the maximum quantity", async () => {
    queries.entries = [
      indexEntry("tee", {
        variants: [
          { id: "m", colorId: "c-noir", size: "M", stock: 5, price: null },
          { id: "l", colorId: "c-noir", size: "L", stock: 2, price: null },
          { id: "s", colorId: "c-noir", size: "S", stock: 0, price: null },
        ],
      }),
    ];

    const modal = await catalog.product("tee");

    expect(modal?.variants.map((variant) => [variant.size, variant.state, variant.stock])).toEqual([
      ["M", "in", 5],
      ["L", "low", 2],
      ["S", "out", 0],
    ]);
    expect(modal?.sizes).toEqual(["S", "M", "L"]);
  });

  it("[FO-04.2] never discloses more than 99 pieces of a variant, the largest quantity of a cart line", async () => {
    queries.entries = [indexEntry("tee", { variants: [{ id: "m", colorId: "c-noir", size: "M", stock: 540, price: null }] })];

    const modal = await catalog.product("tee");

    expect(modal?.variants.map((variant) => [variant.state, variant.stock])).toEqual([["in", 99]]);
  });

  it("[FO-04.4] provides the title, description and share image of the product for the server-rendered page", async () => {
    const modal = await catalog.product("tee");

    // No share image chosen: the card is generated by the seo module, not taken from the first photo.
    expect(modal?.seo).toEqual({ title: null, description: null, imageUrl: null });
    expect(await catalog.product("missing")).toBeNull();
  });

  it("[FO-08.3] gives the share card of the product when a share image was chosen for it", async () => {
    queries.details.set("tee", { seoImageId: "media-tee" });

    expect((await catalog.product("tee"))?.seo.imageUrl).toBe("/medias/media-tee/1/og.webp");
  });

  it("[FO-04] takes the price of a variant into account", async () => {
    pricing.variantPrices.set("tee-L", 12_000);

    const modal = await catalog.product("tee");

    expect(modal?.variants.find((variant) => variant.size === "L")?.price.displayPrice).toBe(12_000);
    expect(modal?.variants.find((variant) => variant.size === "M")?.price.displayPrice).toBe(10_000);
  });

  it("[FO-04] suggests products of the same series first", async () => {
    const series = { id: "s1", slug: "bandeau", name: "Bandeau" };
    queries.entries = [indexEntry("a", { series }), indexEntry("b", { series, categories: {} }), indexEntry("c", { categories: { public: ["hommes"] } }), indexEntry("d", { categories: { public: ["femmes"] } })];

    const modal = await catalog.product("a");

    expect(modal?.related.map((card) => card.slug)).toEqual(["b", "c"]);
  });

  describe("hand-picked suggestions (decision of 12 Dec 2026)", () => {
    const series = { id: "s1", slug: "bandeau", name: "Bandeau" };

    beforeEach(() => {
      queries.entries = [
        indexEntry("a", { series }),
        indexEntry("same-series", { series }),
        indexEntry("x", { categories: {} }),
        indexEntry("y", { categories: {} }),
        indexEntry("z", { categories: {} }),
        indexEntry("w", { categories: {} }),
      ];
    });

    it("[FO-04] shows the hand-picked products first, in their order, then completes with the automatic ones", async () => {
      queries.details.set("a", { suggestedProductIds: ["id-y", "id-x"] });

      const modal = await catalog.product("a");

      expect(modal?.related.map((card) => card.slug)).toEqual(["y", "x", "same-series"]);
    });

    it("[FO-04] skips a hand-picked product that is not published or not visible yet", async () => {
      queries.details.set("a", { suggestedProductIds: ["id-hidden", "id-x"] });

      const modal = await catalog.product("a");

      expect(modal?.related.map((card) => card.slug)).toEqual(["x", "same-series"]);
    });

    it("[FO-04] keeps four cards when more products are hand-picked, the next ones standing in", async () => {
      queries.details.set("a", { suggestedProductIds: ["id-hidden", "id-w", "id-z", "id-y", "id-x", "id-same-series"] });

      const modal = await catalog.product("a");

      expect(modal?.related.map((card) => card.slug)).toEqual(["w", "z", "y", "x"]);
    });

    it("[FO-04.6] prices a hand-picked card through the display price port", async () => {
      pricing.discounts.set("id-x", 30);
      queries.details.set("a", { suggestedProductIds: ["id-x"] });

      const modal = await catalog.product("a");

      expect(modal?.related[0]?.price).toMatchObject({ referencePrice: 10_000, displayPrice: 7_000, discountPercent: 30 });
    });
  });

  it("[FO-01.2] suggests at most five products while typing", async () => {
    queries.entries = Array.from({ length: 8 }, (_, index) => indexEntry(`p${index}`));
    queries.hits = queries.entries.map((entry) => ({ id: entry.id, score: 1 }));

    expect(await catalog.suggestions("p")).toHaveLength(5);
  });

  it("[FO-02] hides the brands block while there is a single brand", async () => {
    queries.brandRecords = [{ id: "b1", slug: "ltdd", name: "LTDD", description: "", logoDarkId: null, logoLightId: null, bannerId: null, showOnHome: true, seoTitle: null, seoDescription: null, seoImageId: null }];

    expect(await catalog.brandsForHome()).toEqual([]);
  });

  it("[BO-06.2] selects the products of a home tab, staff picks in their manual order", async () => {
    queries.entries = [
      indexEntry("a", { staffPick: true, staffPickPosition: 2 }),
      indexEntry("b", { staffPick: true, staffPickPosition: 1 }),
      indexEntry("c"),
    ];

    expect((await catalog.selection("staff-picks")).map((card) => card.slug)).toEqual(["b", "a"]);
    expect((await catalog.selection("new", 1)).map((card) => card.slug)).toHaveLength(1);
  });

  it("[FO-05.1] draws the cards of the campaign page in the order asked, with the displayed price, skipping unpublished products", async () => {
    pricing.discounts.set("id-hoodie", 30);

    const cards = await catalog.cardsByIds(["id-hoodie", "id-missing", "id-tee"]);

    expect(cards.map((card) => card.slug)).toEqual(["hoodie", "tee"]);
    expect(cards[0]?.price).toMatchObject({ referencePrice: 10_000, displayPrice: 7_000, campaignBadge: "-30 %" });
  });
});
