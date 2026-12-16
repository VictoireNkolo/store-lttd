import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { CatalogPricingFacts } from "@/modules/catalog/ports/pricing-facts";
import type { CatalogItemKind, SelectableCatalogItems } from "@/modules/catalog/ports/selectable-items";
import type { MediaReader } from "@/modules/media/ports/media-reader";
import type { SlugRedirects } from "@/modules/seo/ports/slug-redirects";
import type { Clock } from "@/shared/kernel/clock";
import { DomainError } from "@/shared/kernel/errors";
import { assertUsableMedia, MediaNotUsable } from "@/shared/kernel/media-references";
import { sortItems, type SortSpec } from "@/shared/kernel/sorting";
import type { CampaignRepository } from "../ports/campaign-repository";
import { campaignStatus, toPricingRule, type Campaign, type CampaignDraft, type CampaignKind, type CampaignStatus, type PricingRule } from "./campaign";
import { computeDisplayPrice, isTargeted } from "./display-price";

export type CampaignIssue = "period" | "percentage" | "amount" | "fixedPrices" | "fixedPriceItems" | "targets" | "deletedTargets" | "banner" | "seoImage";

export class CampaignInvalid extends DomainError {
  constructor(readonly issues: CampaignIssue[]) {
    super("CAMPAIGN_INVALID", `Invalid campaign: ${issues.join(", ")}.`);
  }
}

export class CampaignNotFound extends DomainError {
  constructor() {
    super("NOT_FOUND", "Campaign not found.");
  }
}

export class CampaignSlugTaken extends DomainError {
  constructor(readonly slug: string) {
    super("SLUG_ALREADY_TAKEN", `The slug "${slug}" is already used.`);
  }
}

export function campaignIssues(draft: CampaignDraft): CampaignIssue[] {
  const issues: CampaignIssue[] = [];
  if (draft.endsAt <= draft.startsAt) issues.push("period");
  if (draft.discountType === "percentage" && (draft.value < 1 || draft.value > 99)) issues.push("percentage");
  if (draft.discountType === "amount" && draft.value < 1) issues.push("amount");
  if (draft.discountType === "fixedPrice") {
    const prices = Object.values(draft.fixedPrices);
    if (prices.length === 0 || prices.some((price) => !Number.isInteger(price) || price < 1)) issues.push("fixedPrices");
  }
  if (draft.scope !== "all" && draft.targetIds.length === 0) issues.push("targets");
  return issues;
}

type Actor = { userId: string };
type CampaignCatalog = Pick<CatalogPricingFacts, "factsFor"> & SelectableCatalogItems;
type Dependencies = { campaigns: CampaignRepository; media: MediaReader; auditLog: AuditLog; slugRedirects: SlugRedirects; catalog: CampaignCatalog };

function snapshot(campaign: CampaignDraft): Record<string, unknown> {
  return { ...campaign, startsAt: campaign.startsAt.toISOString(), endsAt: campaign.endsAt.toISOString() };
}

// Banners and share image are photos (BO-07 §5): a file of another kind is refused with its own message,
// a missing one or one without alternative text is reported with the other issues of the form.
async function mediaIssue(deps: Pick<Dependencies, "media">, ids: (string | null)[], issue: CampaignIssue): Promise<CampaignIssue | null> {
  try {
    await assertUsableMedia(deps.media, ids, { kinds: ["image"] });
    return null;
  } catch (error) {
    if (error instanceof MediaNotUsable && error.reason !== "wrongKind") return issue;
    throw error;
  }
}

// Every fixed price names a product, or a variant, that the campaign itself covers (selection and exclusions).
async function fixedPricesInCampaign(catalog: CampaignCatalog, draft: CampaignDraft): Promise<boolean> {
  const keys = Object.keys(draft.fixedPrices);
  if (keys.length === 0) return true;
  const [products, variants] = await Promise.all([catalog.selectableProducts(), catalog.selectableVariants()]);
  const productIds = new Set(products.map((product) => product.id));
  const productOfVariant = new Map(variants.map((variant) => [variant.id, variant.productId]));
  const requests = keys.map((key) => (productIds.has(key) ? { productId: key, variantId: null } : { productId: productOfVariant.get(key) ?? "", variantId: key }));
  if (requests.some((request) => request.productId === "")) return false;
  const facts = await catalog.factsFor(requests);
  const rule = toPricingRule({ id: "draft", updatedAt: new Date(0), ...draft });
  return facts.length === requests.length && facts.every((fact) => isTargeted(rule, { ...fact, referencePrice: fact.variantPrice ?? fact.basePrice }));
}

// The selection and the exclusions name items that still exist: a form opened before a purge or a variant deletion
// would otherwise store the dead identifier again (BO-05 §7). Refused rather than dropped: the person sees what changed.
async function targetsExist(catalog: CampaignCatalog, draft: CampaignDraft): Promise<boolean> {
  const allExist = async (kind: CatalogItemKind, ids: readonly string[]) => {
    const wanted = [...new Set(ids)];
    return wanted.length === 0 || (await catalog.existingIds(kind, wanted)).length === wanted.length;
  };
  if (draft.scope !== "all" && !(await allExist(draft.scope, draft.targetIds))) return false;
  return allExist("products", draft.excludedProductIds);
}

// Everything that makes a campaign unusable, except its address: what the form checks, and what a campaign coming
// back from the trash must still pass to stay enabled.
export async function campaignContentIssues(deps: Pick<Dependencies, "media" | "catalog">, draft: CampaignDraft): Promise<CampaignIssue[]> {
  const issues = campaignIssues(draft);
  const mediaIssues = [await mediaIssue(deps, [draft.bannerId, draft.mobileBannerId], "banner"), await mediaIssue(deps, [draft.seoImageId], "seoImage")];
  issues.push(...mediaIssues.filter((issue): issue is CampaignIssue => issue !== null));
  if (!(await targetsExist(deps.catalog, draft))) issues.push("deletedTargets");
  if (draft.discountType === "fixedPrice" && !(await fixedPricesInCampaign(deps.catalog, draft))) issues.push("fixedPriceItems");
  return issues;
}

async function assertSavable(deps: Dependencies, draft: CampaignDraft, exceptId?: string): Promise<void> {
  const issues = await campaignContentIssues(deps, draft);
  if (issues.length > 0) throw new CampaignInvalid(issues);
  if (await deps.campaigns.slugTaken(draft.slug, exceptId)) throw new CampaignSlugTaken(draft.slug);
}

export class SaveCampaign {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; campaignId: string | null; draft: CampaignDraft }): Promise<{ campaignId: string }> {
    const { campaigns, auditLog } = this.deps;
    const before = input.campaignId ? await campaigns.findById(input.campaignId) : null;
    if (input.campaignId && !before) throw new CampaignNotFound();
    await assertSavable(this.deps, input.draft, input.campaignId ?? undefined);

    const id = input.campaignId ?? (await campaigns.create(input.draft, input.actor.userId));
    if (input.campaignId) await campaigns.update(input.campaignId, input.draft, input.actor.userId);
    await this.keepAddressWorking(before?.slug ?? null, input.draft.slug);

    await auditLog.record({
      userId: input.actor.userId,
      action: input.campaignId ? "campaign.updated" : "campaign.created",
      module: "campaigns",
      entityType: "Campaign",
      entityId: id,
      before: before ? snapshot(before) : undefined,
      after: snapshot(input.draft),
    });
    return { campaignId: id };
  }

  // A new campaign frees its address from older redirects; a renamed one redirects its old address (BO-07.7).
  private async keepAddressWorking(previousSlug: string | null, slug: string): Promise<void> {
    if (previousSlug === slug) return;
    await this.deps.slugRedirects.slugChanged(previousSlug === null ? null : { kind: "campaign", slug: previousSlug }, { kind: "campaign", slug });
  }
}

// The copy starts disabled, so that it never runs by accident (BO-06 §1, duplication).
export class DuplicateCampaign {
  constructor(private readonly deps: Dependencies & { copySuffix: string }) {}

  async execute(input: { actor: Actor; campaignId: string }): Promise<{ campaignId: string }> {
    const source = await this.deps.campaigns.findById(input.campaignId);
    if (!source) throw new CampaignNotFound();
    let slug = `${source.slug}-copie`;
    for (let attempt = 2; await this.deps.campaigns.slugTaken(slug); attempt += 1) slug = `${source.slug}-copie-${attempt}`;

    const { id: _id, updatedAt: _updatedAt, ...draft } = source;
    const copy: CampaignDraft = { ...draft, name: `${source.name} ${this.deps.copySuffix}`, slug, enabled: false };
    // A banner or the share image may have been deleted, or lost its alternative text, since the source was saved.
    const mediaIssues = [await mediaIssue(this.deps, [copy.bannerId, copy.mobileBannerId], "banner"), await mediaIssue(this.deps, [copy.seoImageId], "seoImage")];
    const broken = mediaIssues.filter((issue): issue is CampaignIssue => issue !== null);
    if (broken.length > 0) throw new CampaignInvalid(broken);
    const id = await this.deps.campaigns.create(copy, input.actor.userId);
    await this.deps.slugRedirects.slugChanged(null, { kind: "campaign", slug });
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "campaign.duplicated",
      module: "campaigns",
      entityType: "Campaign",
      entityId: id,
      after: { ...snapshot(copy), sourceId: source.id },
    });
    return { campaignId: id };
  }
}

export class DeleteCampaign {
  constructor(private readonly deps: Pick<Dependencies, "campaigns" | "auditLog">) {}

  async execute(input: { actor: Actor; campaignId: string }): Promise<void> {
    const before = await this.deps.campaigns.findById(input.campaignId);
    if (!before) throw new CampaignNotFound();
    await this.deps.campaigns.softDelete(input.campaignId, input.actor.userId);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "campaign.deleted",
      module: "campaigns",
      entityType: "Campaign",
      entityId: input.campaignId,
      before: snapshot(before),
    });
  }
}

export type PreviewLine = { productId: string; name: string; ref: string; referencePrice: number; discountedPrice: number; saving: number };

// Which campaign wins on the shared products: the highest priority, or the lowest price on equal priority (FO-05.2).
export type CampaignOverlap = { campaignId: string; name: string; sharedProducts: number; winner: "this" | "other" | "lowestPrice" };

export type CampaignPreview = { status: ReturnType<typeof campaignStatus>; lines: PreviewLine[]; overlaps: CampaignOverlap[] };

function periodsIntersect(a: PricingRule, b: PricingRule): boolean {
  return a.startsAt <= b.endsAt && b.startsAt <= a.endsAt;
}

// Control before activation (docs/back-office/06 §1): the products concerned with their prices, and the
// overlaps with the other enabled campaigns that are not over.
export class PreviewCampaign {
  constructor(private readonly deps: { campaigns: CampaignRepository; catalog: CatalogPricingFacts; clock: Clock }) {}

  async execute(input: { campaignId: string }): Promise<CampaignPreview> {
    const campaign = await this.deps.campaigns.findById(input.campaignId);
    if (!campaign) throw new CampaignNotFound();
    const now = this.deps.clock.now();
    const rule = toPricingRule(campaign);
    const productIds = await this.productsOf(rule);

    return {
      status: campaignStatus(campaign, now),
      lines: await this.lines(campaign, rule, productIds),
      overlaps: rule.enabled ? await this.overlaps(rule, new Set(productIds), now) : [],
    };
  }

  private productsOf(rule: PricingRule): Promise<string[]> {
    return this.deps.catalog.publishedProductIdsIn({ scope: rule.scope, targetIds: rule.targetIds, excludedProductIds: rule.excludedProductIds });
  }

  private async lines(campaign: Campaign, rule: PricingRule, productIds: string[]): Promise<PreviewLine[]> {
    const [cards, facts] = await Promise.all([
      this.deps.catalog.productCards(productIds),
      this.deps.catalog.factsFor(productIds.map((productId) => ({ productId }))),
    ]);
    const factsById = new Map(facts.map((fact) => [fact.productId, fact]));
    // Priced as if the campaign were running, alone: the overlaps say which one wins.
    const asRunning = { ...rule, enabled: true };
    return cards.flatMap((card) => {
      const fact = factsById.get(card.id);
      if (!fact) return [];
      const computed = computeDisplayPrice({ ...fact, referencePrice: fact.basePrice }, [asRunning], campaign.startsAt);
      if (!computed.rule) return [];
      return [{ productId: card.id, name: card.name, ref: card.ref, referencePrice: computed.referencePrice, discountedPrice: computed.displayPrice, saving: computed.referencePrice - computed.displayPrice }];
    });
  }

  private async overlaps(rule: PricingRule, products: Set<string>, now: Date): Promise<CampaignOverlap[]> {
    const others = (await this.deps.campaigns.upcomingRules(now)).filter((other) => other.id !== rule.id && periodsIntersect(rule, other));
    const result: CampaignOverlap[] = [];
    for (const other of others) {
      const shared = (await this.productsOf(other)).filter((id) => products.has(id)).length;
      if (shared === 0) continue;
      const winner = rule.priority === other.priority ? "lowestPrice" : rule.priority > other.priority ? "this" : "other";
      result.push({ campaignId: other.id, name: other.name, sharedProducts: shared, winner });
    }
    return result;
  }
}

export type CampaignOverview = Campaign & { status: ReturnType<typeof campaignStatus>; productCount: number };

// Columns the list can be sorted by (BO-03.2): a white list, so an address cannot ask for another column.
export const CAMPAIGN_SORT_FIELDS = ["name", "discount", "period", "products", "status"] as const;
export type CampaignSortField = (typeof CAMPAIGN_SORT_FIELDS)[number];

export type CampaignListQuery = { search?: string; status?: CampaignStatus; kind?: CampaignKind; sort?: SortSpec<CampaignSortField> };

const STATUS_ORDER: Record<CampaignStatus, number> = { active: 0, scheduled: 1, disabled: 2, ended: 3 };

// List of /admin/soldes: computed status, dates and number of products concerned (docs/back-office/06 §1).
export class ListCampaigns {
  constructor(private readonly deps: { campaigns: CampaignRepository; catalog: CatalogPricingFacts; clock: Clock }) {}

  // The list is small, so it is filtered and sorted here: the status is computed, never stored.
  async execute(query: CampaignListQuery = {}): Promise<CampaignOverview[]> {
    const now = this.deps.clock.now();
    const term = query.search?.trim().toLowerCase();
    const matching = (await this.deps.campaigns.list()).filter(
      (campaign) =>
        (!term || `${campaign.name} ${campaign.slug}`.toLowerCase().includes(term)) &&
        (!query.kind || campaign.kind === query.kind) &&
        (!query.status || campaignStatus(campaign, now) === query.status),
    );
    const overviews = await Promise.all(
      matching.map(async (campaign) => ({
        ...campaign,
        status: campaignStatus(campaign, now),
        productCount: (await this.deps.catalog.publishedProductIdsIn({ scope: campaign.scope, targetIds: campaign.targetIds, excludedProductIds: campaign.excludedProductIds })).length,
      })),
    );
    if (!query.sort) return overviews;
    return sortItems(overviews, query.sort, {
      name: (campaign) => campaign.name,
      // Percentages, amounts and typed prices are not comparable: the discount sorts by type, then by value.
      discount: (campaign) => (campaign.discountType === "fixedPrice" ? 1_000_000_000 : campaign.discountType === "amount" ? 1_000_000 + campaign.value : campaign.value),
      period: (campaign) => campaign.startsAt,
      products: (campaign) => campaign.productCount,
      status: (campaign) => STATUS_ORDER[campaign.status],
    });
  }
}
