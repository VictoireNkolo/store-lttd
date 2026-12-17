import type { DisplayPrice, DisplayPricing } from "@/modules/campaigns/ports/display-pricing";
import type { MediaLookup, MediaView } from "@/modules/media/ports/media-lookup";
import type { Clock } from "@/shared/kernel/clock";
import type { WornByReader } from "../ports/worn-by";
import type { StorefrontQueries } from "../ports/storefront-queries";
import { badgesFor, bestSellerIds, colorState, isNewProduct, isOrderable, orderSizes, stockState, thresholdFor } from "./product-display";
import { DISPLAYED_SUGGESTIONS } from "./product-suggestions";
import { richDocToHtml, sanitizeRichDoc, type RichDoc } from "@/shared/kernel/rich-text";
import {
  applyFilters,
  defaultSort,
  facetCounts,
  pageSlice,
  sortCandidates,
  STORE_PAGE_SIZE,
  type StoreCandidate,
} from "./store-filtering";
import type {
  BrandRecord,
  BrandView,
  CategoryRecord,
  CategoryTileView,
  DetailVariantView,
  MenuCatalog,
  PriceView,
  ProductCardView,
  ProductDetailRecord,
  ProductDetailView,
  SelectionKey,
  SeriesCardView,
  SizeGuideView,
  SeriesRecord,
  StoreIndexEntry,
  StoreListing,
  StoreQuery,
  StoreRestriction,
  SuggestionView,
} from "./storefront-types";

export type FeaturedConfig = { newDays: number; itemCount: number };

type Dependencies = {
  queries: StorefrontQueries;
  // Public port of campaigns: the only source of prices.
  pricing: DisplayPricing;
  media: MediaLookup;
  clock: Clock;
  lowStockThreshold: () => Promise<number>;
  featured: () => Promise<FeaturedConfig>;
  wornBy: WornByReader;
};

const SUGGESTION_COUNT = 5;
const RELATED_COUNT = DISPLAYED_SUGGESTIONS;
// A line of the cart never holds more (verify-cart): the modal needs no larger quantity, so the stock is not disclosed beyond it.
const MAX_DISCLOSED_STOCK = 99;
// The adapters hand over a document that is already sanitized.
const htmlOf = (doc: RichDoc | null) => (doc ? richDocToHtml(doc) : "");

type Context = { now: Date; threshold: number; featured: FeaturedConfig; bestSellers: Set<string>; entries: StoreIndexEntry[] };

export function toPriceView(price: DisplayPrice): PriceView {
  return {
    referencePrice: price.referencePrice,
    displayPrice: price.displayPrice,
    discountPercent: price.discountPercent,
    campaignBadge: price.campaign?.badgeLabel ?? null,
    campaignEndsAt: price.campaign?.endsAt?.toISOString() ?? null,
  };
}

const compareNewest = (a: StoreIndexEntry, b: StoreIndexEntry) => b.addedAt.getTime() - a.addedAt.getTime() || a.position - b.position;

// Read side of the catalog for the storefront: Store, search, series, brands, product modal, home selections.
// It never computes a price: every amount comes from the `pricing` port.
export class StorefrontCatalog {
  constructor(private readonly deps: Dependencies) {}

  private async context(): Promise<Context> {
    const now = this.deps.clock.now();
    const [entries, threshold, featured] = await Promise.all([this.deps.queries.index(now), this.deps.lowStockThreshold(), this.deps.featured()]);
    return { now, threshold, featured, bestSellers: bestSellerIds(entries), entries };
  }

  private async pricesByProduct(entries: readonly StoreIndexEntry[]): Promise<Map<string, DisplayPrice>> {
    const prices = await this.deps.pricing.pricesFor(entries.map((entry) => ({ productId: entry.id })));
    return new Map(prices.map((price) => [price.productId, price]));
  }

  private firstImageIds(entries: readonly StoreIndexEntry[]): string[] {
    return entries.flatMap((entry) => {
      const id = entry.colors.find((color) => color.mediaIds.length > 0)?.mediaIds[0];
      return id ? [id] : [];
    });
  }

  private async cardsOf(entries: readonly StoreIndexEntry[], context: Context, known?: Map<string, DisplayPrice>): Promise<ProductCardView[]> {
    const [prices, views] = await Promise.all([known ? Promise.resolve(known) : this.pricesByProduct(entries), this.deps.media.viewsOf(this.firstImageIds(entries))]);
    const imageById = new Map(views.map((view) => [view.id, view]));
    return entries.flatMap((entry) => {
      const price = prices.get(entry.id);
      if (!price) return [];
      const imageId = entry.colors.find((color) => color.mediaIds.length > 0)?.mediaIds[0];
      return [
        {
          id: entry.id,
          ref: entry.ref,
          slug: entry.slug,
          name: entry.name,
          series: entry.series ? { slug: entry.series.slug, name: entry.series.name } : null,
          image: imageId ? (imageById.get(imageId) ?? null) : null,
          price: toPriceView(price),
          badges: badgesFor(entry, { isNew: isNewProduct(entry, context.now, context.featured.newDays), isBestSeller: context.bestSellers.has(entry.id) }),
        },
      ];
    });
  }

  // Cards of the products asked (campaign page), in the order given; a product that is not published is skipped.
  async cardsByIds(productIds: readonly string[]): Promise<ProductCardView[]> {
    const context = await this.context();
    const byId = new Map(context.entries.map((entry) => [entry.id, entry]));
    return this.cardsOf(productIds.flatMap((id) => byId.get(id) ?? []), context);
  }

  // --- Store -----------------------------------------------------------------------------------------

  // The category types that act as filters: their slugs are the names of the URL parameters.
  async filterTypeSlugs(): Promise<string[]> {
    return (await this.deps.queries.definitions()).types.map((type) => type.slug);
  }

  // `restriction`: the products a page is limited to, whatever the visitor chooses (campaign page, FO-05): the
  // listing, its counts and its price bounds only consider them.
  async listing(query: StoreQuery, restriction?: StoreRestriction): Promise<StoreListing> {
    const [context, definitions] = await Promise.all([this.context(), this.deps.queries.definitions()]);
    const hits = query.search ? await this.deps.queries.search(query.search) : null;
    const scores = hits ? new Map(hits.map((hit) => [hit.id, hit.score])) : null;
    const allowed = restriction ? new Set(restriction.productIds) : null;
    const matching = context.entries.filter((entry) => (!scores || scores.has(entry.id)) && (!allowed || allowed.has(entry.id)));

    const prices = await this.pricesByProduct(matching);
    const candidates: StoreCandidate[] = matching.flatMap((entry) => {
      const price = prices.get(entry.id);
      if (!price) return [];
      return [
        {
          entry,
          displayPrice: price.displayPrice,
          onSale: price.displayPrice < price.referencePrice,
          inStock: isOrderable(entry),
          isNew: isNewProduct(entry, context.now, context.featured.newDays),
          isBestSeller: context.bestSellers.has(entry.id),
          relevance: scores?.get(entry.id) ?? 0,
        },
      ];
    });

    const sort = query.sort ?? defaultSort(Boolean(query.search));
    const ordered = sortCandidates(applyFilters(candidates, query), sort);
    const { items, hasMore } = pageSlice(ordered, query.page);
    const colors = new Map(candidates.flatMap((candidate) => candidate.entry.colors).map((color) => [color.code, { code: color.code, name: color.name, hex: color.hex }]));

    return {
      items: await this.cardsOf(
        items.map((candidate) => candidate.entry),
        context,
        prices,
      ),
      total: ordered.length,
      page: query.page,
      pageSize: STORE_PAGE_SIZE,
      hasMore,
      sort,
      facets: facetCounts(candidates, query, definitions),
      definitions,
      colors: [...colors.values()],
      sizes: orderSizes(candidates.flatMap((candidate) => candidate.entry.variants.map((variant) => variant.size)), [...new Set(candidates.flatMap((candidate) => candidate.entry.sizeChartSizes))]),
      // A restricted page (campaign) offers nothing outside its products: no full-price best-seller.
      suggestions: ordered.length === 0 && !restriction ? await this.bestSellerCards(context, RELATED_COUNT) : [],
    };
  }

  private async bestSellerCards(context: Context, count: number): Promise<ProductCardView[]> {
    const chosen = context.entries.filter((entry) => context.bestSellers.has(entry.id)).sort(compareNewest).slice(0, count);
    return this.cardsOf(chosen, context);
  }

  // Home selections (docs/front-office/02, "selection" section): manual order for staff picks.
  async selection(key: SelectionKey, count?: number): Promise<ProductCardView[]> {
    const context = await this.context();
    const limit = count ?? context.featured.itemCount;
    const byKey: Record<SelectionKey, () => StoreIndexEntry[]> = {
      new: () => context.entries.filter((entry) => isNewProduct(entry, context.now, context.featured.newDays)).sort(compareNewest),
      "best-sellers": () => context.entries.filter((entry) => context.bestSellers.has(entry.id)).sort(compareNewest),
      "staff-picks": () =>
        context.entries.filter((entry) => entry.staffPick).sort((a, b) => (a.staffPickPosition ?? Number.MAX_SAFE_INTEGER) - (b.staffPickPosition ?? Number.MAX_SAFE_INTEGER) || compareNewest(a, b)),
    };
    return this.cardsOf(byKey[key]().slice(0, limit), context);
  }

  // --- Search suggestions -------------------------------------------------------------------------

  async suggestions(term: string): Promise<SuggestionView[]> {
    const hits = await this.deps.queries.search(term);
    if (hits.length === 0) return [];
    const context = await this.context();
    const byId = new Map(context.entries.map((entry) => [entry.id, entry]));
    const entries = hits.flatMap((hit) => byId.get(hit.id) ?? []).slice(0, SUGGESTION_COUNT);
    const cards = await this.cardsOf(entries, context);
    return cards.map((card) => ({ slug: card.slug, name: card.name, image: card.image, price: card.price }));
  }

  // --- Product modal ------------------------------------------------------------------------------

  async product(slug: string): Promise<ProductDetailView | null> {
    const record = await this.deps.queries.detail(slug, this.deps.clock.now());
    return record ? this.detailView(record) : null;
  }

  // The modal of a product as the storefront would show it once published, for the signed preview of the admin
  // (BO-03.5): same view and same displayed price, but the product need not be published.
  async previewProduct(productId: string): Promise<ProductDetailView | null> {
    const record = await this.deps.queries.detailForPreview(productId);
    return record ? this.detailView(record) : null;
  }

  private async detailView(record: ProductDetailRecord): Promise<ProductDetailView | null> {
    const now = this.deps.clock.now();
    const context = await this.context();
    const threshold = thresholdFor(record, context.threshold);

    const requests = [{ productId: record.id }, ...record.variants.map((variant) => ({ productId: record.id, variantId: variant.id }))];
    const prices = await this.deps.pricing.pricesFor(requests);
    const productPrice = prices.find((price) => price.variantId === null);
    if (!productPrice) return null;
    const variantPrices = new Map(prices.filter((price) => price.variantId !== null).map((price) => [price.variantId as string, price]));

    const mediaIds = [...new Set([...record.colors.flatMap((color) => color.mediaIds), ...(record.seoImageId ? [record.seoImageId] : [])])];
    const [views, related, wornBy] = await Promise.all([this.deps.media.viewsOf(mediaIds), this.relatedTo(record, context), this.deps.wornBy.wornBy(record.id)]);
    const viewById = new Map(views.map((view) => [view.id, view]));

    const variants: DetailVariantView[] = record.variants.map((variant) => ({
      id: variant.id,
      colorId: variant.colorId,
      size: variant.size,
      stock: Math.min(Math.max(0, variant.stock), MAX_DISCLOSED_STOCK),
      state: stockState(variant.stock, threshold),
      price: toPriceView(variantPrices.get(variant.id) ?? productPrice),
    }));
    const colors = record.colors.map((color) => ({
      id: color.id,
      code: color.code,
      name: color.name,
      hex: color.hex,
      images: color.mediaIds.flatMap((id) => viewById.get(id) ?? []),
      state: colorState(record.variants, color.id, threshold),
    }));
    const seoImage = record.seoImageId ? viewById.get(record.seoImageId) : undefined;

    return {
      id: record.id,
      ref: record.ref,
      slug: record.slug,
      name: record.name,
      shortDescription: record.shortDescription,
      descriptionHtml: richDocToHtml(sanitizeRichDoc(record.description)),
      brand: { slug: record.brand.slug, name: record.brand.name },
      series: record.series ? { slug: record.series.slug, name: record.series.name } : null,
      badges: badgesFor(record, { isNew: isNewProduct(record, now, context.featured.newDays), isBestSeller: context.bestSellers.has(record.id) }),
      availability: record.availability,
      price: toPriceView(productPrice),
      colors,
      sizes: orderSizes(record.variants.map((variant) => variant.size), record.sizeChart.sizes),
      variants,
      attributes: Object.entries(record.attributes)
        .filter(([, value]) => value.trim() !== "")
        .map(([key, value]) => ({ label: record.attributeLabels[key] ?? key, value })),
      sizeGuide: record.sizeChart.guide && record.sizeChart.guide.rows.length > 0 ? record.sizeChart.guide : null,
      sizeGuideHtml: htmlOf(record.sizeChart.guideText),
      related,
      wornBy,
      seo: {
        title: record.seoTitle,
        description: record.seoDescription,
        // Only the image chosen for the share card: without one, the seo module generates the card (docs/front-office/08 §4).
        imageUrl: seoImage?.openGraphUrl ?? null,
      },
    };
  }

  // Hand-picked products first (decision of 12 Dec 2026), completed by the same series, then products sharing
  // categories (FO-04 §2, "Suggestions"). The index only holds published, visible products.
  private async relatedTo(record: ProductDetailRecord, context: Context): Promise<ProductCardView[]> {
    const byId = new Map(context.entries.map((entry) => [entry.id, entry]));
    const handPicked = record.suggestedProductIds.flatMap((id) => (id !== record.id ? (byId.get(id) ?? []) : [])).slice(0, RELATED_COUNT);
    const taken = new Set([record.id, ...handPicked.map((entry) => entry.id)]);

    const shared = (other: StoreIndexEntry) =>
      Object.entries(record.categories).reduce((total, [type, slugs]) => total + slugs.filter((slug) => (other.categories[type] ?? []).includes(slug)).length, 0);
    const score = (other: StoreIndexEntry) => (record.series && other.series?.id === record.series.id ? 10 : 0) + shared(other);
    const automatic = context.entries
      .filter((other) => !taken.has(other.id) && score(other) > 0)
      .sort((a, b) => score(b) - score(a) || compareNewest(a, b))
      .slice(0, RELATED_COUNT - handPicked.length);
    return this.cardsOf([...handPicked, ...automatic], context);
  }

  // --- Menus, series, brands, categories -------------------------------------------------------------

  async menu(): Promise<MenuCatalog> {
    const [categories, series] = await Promise.all([this.deps.queries.categories(), this.deps.queries.series()]);
    const columns = new Map<string, MenuCatalog["columns"][number]>();
    for (const category of categories) {
      if (!category.typeShowInMenu || !category.showInMenu) continue;
      const column = columns.get(category.typeSlug) ?? { typeSlug: category.typeSlug, typeName: category.typeName, categories: [] };
      column.categories.push({ slug: category.slug, name: category.name, href: `/store/${category.typeSlug}/${category.slug}` });
      columns.set(category.typeSlug, column);
    }
    const visuals = new Map((await this.deps.media.viewsOf(series.flatMap((item) => (item.visualId ? [item.visualId] : [])))).map((view) => [view.id, view]));
    return {
      columns: [...columns.values()],
      series: series.map((item) => ({ slug: item.slug, name: item.name, visual: item.visualId ? (visuals.get(item.visualId) ?? null) : null, background: item.background })),
    };
  }

  async seriesCards(): Promise<SeriesCardView[]> {
    const [series, context] = await Promise.all([this.deps.queries.series(), this.context()]);
    const visuals = new Map((await this.deps.media.viewsOf(series.flatMap((item) => (item.visualId ? [item.visualId] : [])))).map((view) => [view.id, view]));
    return series.map((item) => ({
      slug: item.slug,
      name: item.name,
      description: item.description,
      visual: item.visualId ? (visuals.get(item.visualId) ?? null) : null,
      background: item.background,
      productCount: context.entries.filter((entry) => entry.series?.id === item.id).length,
    }));
  }

  async seriesBySlug(slug: string): Promise<{ record: SeriesRecord; card: SeriesCardView } | null> {
    const record = (await this.deps.queries.series()).find((item) => item.slug === slug);
    if (!record) return null;
    const card = (await this.seriesCards()).find((item) => item.slug === slug);
    return card ? { record, card } : null;
  }

  async brandBySlug(slug: string): Promise<{ record: BrandRecord; view: BrandView; series: SeriesCardView[] } | null> {
    const record = (await this.deps.queries.brands()).find((item) => item.slug === slug);
    if (!record) return null;
    const ids = [record.logoDarkId, record.logoLightId, record.bannerId].filter((id): id is string => id !== null);
    const views = new Map((await this.deps.media.viewsOf(ids)).map((view) => [view.id, view]));
    const pick = (id: string | null) => (id ? (views.get(id) ?? null) : null);
    const allSeries = await this.deps.queries.series();
    const ofBrand = new Set(allSeries.filter((item) => item.brand.id === record.id).map((item) => item.slug));
    return {
      record,
      view: { slug: record.slug, name: record.name, description: record.description, logoDark: pick(record.logoDarkId), logoLight: pick(record.logoLightId), banner: pick(record.bannerId) },
      series: (await this.seriesCards()).filter((card) => ofBrand.has(card.slug)),
    };
  }

  // Tabs of /guide-des-tailles (FO-07 §8): a chart with neither measurements nor text has no tab.
  async sizeGuides(): Promise<SizeGuideView[]> {
    return (await this.deps.queries.sizeCharts()).flatMap((chart) => {
      const guide = chart.guide && chart.guide.rows.length > 0 ? chart.guide : null;
      const textHtml = htmlOf(chart.guideText);
      return guide || textHtml ? [{ slug: chart.slug, name: chart.name, guide, textHtml }] : [];
    });
  }

  // Brands shown on the home page; the section is hidden while there is only one brand.
  async brandsForHome(): Promise<BrandView[]> {
    const brands = await this.deps.queries.brands();
    if (brands.length < 2) return [];
    const flagged = brands.filter((brand) => brand.showOnHome);
    const views = new Map((await this.deps.media.viewsOf(flagged.flatMap((brand) => [brand.logoDarkId, brand.logoLightId].filter((id): id is string => id !== null)))).map((view) => [view.id, view]));
    return flagged.map((brand) => ({
      slug: brand.slug,
      name: brand.name,
      description: brand.description,
      logoDark: brand.logoDarkId ? (views.get(brand.logoDarkId) ?? null) : null,
      logoLight: brand.logoLightId ? (views.get(brand.logoLightId) ?? null) : null,
      banner: null,
    }));
  }

  async categoryBySlugs(typeSlug: string, slug: string): Promise<{ record: CategoryRecord; image: MediaView | null; banner: MediaView | null } | null> {
    const record = (await this.deps.queries.categories()).find((item) => item.typeSlug === typeSlug && item.slug === slug);
    if (!record) return null;
    const views = new Map((await this.deps.media.viewsOf([record.imageId, record.bannerId].filter((id): id is string => id !== null))).map((view) => [view.id, view]));
    return { record, image: record.imageId ? (views.get(record.imageId) ?? null) : null, banner: record.bannerId ? (views.get(record.bannerId) ?? null) : null };
  }

  // Home tiles: the first home category type gives the audiences, the others the shortcuts (FO-02, sections II and III).
  async homeCategoryTiles(): Promise<{ audiences: CategoryTileView[]; categories: CategoryTileView[] }> {
    const [categories, context] = await Promise.all([this.deps.queries.categories(), this.context()]);
    const flagged = categories.filter((category) => category.typeShowOnHome && category.showOnHome);
    if (flagged.length === 0) return { audiences: [], categories: [] };
    const firstType = flagged[0]?.typeSlug;

    // A category without its own image borrows the first photo of its newest product.
    const fallbackId = (category: CategoryRecord): string | null => {
      const owner = context.entries.filter((entry) => (entry.categories[category.typeSlug] ?? []).includes(category.slug)).sort(compareNewest)[0];
      return owner?.colors.find((color) => color.mediaIds.length > 0)?.mediaIds[0] ?? null;
    };
    const imageIds = flagged.map((category) => category.imageId ?? fallbackId(category)).filter((id): id is string => id !== null);
    const views = new Map((await this.deps.media.viewsOf(imageIds)).map((view) => [view.id, view]));
    const tile = (category: CategoryRecord): CategoryTileView => {
      const imageId = category.imageId ?? fallbackId(category);
      return { slug: category.slug, typeSlug: category.typeSlug, name: category.name, image: imageId ? (views.get(imageId) ?? null) : null, href: `/store/${category.typeSlug}/${category.slug}` };
    };
    return {
      audiences: flagged.filter((category) => category.typeSlug === firstType).map(tile),
      categories: flagged.filter((category) => category.typeSlug !== firstType).map(tile),
    };
  }
}
