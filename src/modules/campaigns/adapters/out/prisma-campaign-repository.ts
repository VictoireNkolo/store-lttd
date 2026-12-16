import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { toPricingRule, type Campaign, type CampaignDraft, type PricingRule } from "../../application/campaign";
import type { CampaignRepository } from "../../ports/campaign-repository";

export const WITH_RULES = { targets: { select: { targetId: true } }, exclusions: { select: { productId: true } }, prices: { select: { itemId: true, price: true } } } as const;

export type CampaignRow = Prisma.CampaignGetPayload<{ include: typeof WITH_RULES }>;

export function toCampaign(row: CampaignRow): Campaign {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    kind: row.kind,
    discountType: row.discountType,
    value: row.value,
    scope: row.scope,
    targetIds: row.targets.map((target) => target.targetId),
    excludedProductIds: row.exclusions.map((exclusion) => exclusion.productId),
    fixedPrices: Object.fromEntries(row.prices.map((price) => [price.itemId, price.price])),
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    priority: row.priority,
    enabled: row.enabled,
    badgeLabel: row.badgeLabel,
    intro: row.intro,
    bannerId: row.bannerId,
    mobileBannerId: row.mobileBannerId,
    showInMenu: row.showInMenu,
    showCountdown: row.showCountdown,
    showInAnnouncementBar: row.showInAnnouncementBar,
    announcementText: row.announcementText,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoImageId: row.seoImageId,
    updatedAt: row.updatedAt,
  };
}

function toPrisma(draft: CampaignDraft) {
  return {
    name: draft.name,
    slug: draft.slug,
    kind: draft.kind,
    discountType: draft.discountType,
    value: draft.discountType === "fixedPrice" ? 0 : draft.value,
    scope: draft.scope,
    startsAt: draft.startsAt,
    endsAt: draft.endsAt,
    priority: draft.priority,
    enabled: draft.enabled,
    badgeLabel: draft.badgeLabel,
    intro: draft.intro,
    bannerId: draft.bannerId,
    mobileBannerId: draft.mobileBannerId,
    showInMenu: draft.showInMenu,
    showCountdown: draft.showCountdown,
    showInAnnouncementBar: draft.showInAnnouncementBar,
    announcementText: draft.announcementText,
    seoTitle: draft.seoTitle,
    seoDescription: draft.seoDescription,
    seoImageId: draft.seoImageId,
  };
}

function rulesData(draft: CampaignDraft) {
  return {
    targets: { create: draft.scope === "all" ? [] : [...new Set(draft.targetIds)].map((targetId) => ({ targetId })) },
    exclusions: { create: [...new Set(draft.excludedProductIds)].map((productId) => ({ productId })) },
    prices: { create: draft.discountType === "fixedPrice" ? Object.entries(draft.fixedPrices).map(([itemId, price]) => ({ itemId, price })) : [] },
  };
}

export class PrismaCampaignRepository implements CampaignRepository {
  constructor(private readonly client: TransactionClient) {}

  async activeRules(at: Date): Promise<PricingRule[]> {
    const rows = await this.client.campaign.findMany({
      where: { deletedAt: null, enabled: true, startsAt: { lte: at }, endsAt: { gte: at } },
      include: WITH_RULES,
    });
    return rows.map((row) => toPricingRule(toCampaign(row)));
  }

  async upcomingRules(at: Date): Promise<PricingRule[]> {
    const rows = await this.client.campaign.findMany({ where: { deletedAt: null, enabled: true, endsAt: { gte: at } }, include: WITH_RULES });
    return rows.map((row) => toPricingRule(toCampaign(row)));
  }

  async list(): Promise<Campaign[]> {
    const rows = await this.client.campaign.findMany({ where: { deletedAt: null }, include: WITH_RULES, orderBy: [{ startsAt: "desc" }, { name: "asc" }] });
    return rows.map(toCampaign);
  }

  async findById(id: string): Promise<Campaign | null> {
    const row = await this.client.campaign.findFirst({ where: { id, deletedAt: null }, include: WITH_RULES });
    return row ? toCampaign(row) : null;
  }

  // Deleted campaigns keep their slug: restoring one from the trash must not collide.
  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return (await this.client.campaign.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async create(draft: CampaignDraft, actorId: string): Promise<string> {
    const row = await this.client.campaign.create({ data: { ...toPrisma(draft), ...rulesData(draft), createdBy: actorId, updatedBy: actorId }, select: { id: true } });
    return row.id;
  }

  async update(id: string, draft: CampaignDraft, actorId: string): Promise<void> {
    await this.client.campaignTarget.deleteMany({ where: { campaignId: id } });
    await this.client.campaignExclusion.deleteMany({ where: { campaignId: id } });
    await this.client.campaignPrice.deleteMany({ where: { campaignId: id } });
    await this.client.campaign.update({ where: { id }, data: { ...toPrisma(draft), ...rulesData(draft), updatedBy: actorId } });
  }

  async softDelete(id: string, actorId: string): Promise<void> {
    await this.client.campaign.update({ where: { id }, data: { deletedAt: new Date(), updatedBy: actorId } });
  }

  async nextBoundaryAfter(at: Date): Promise<Date | null> {
    const where = { deletedAt: null, enabled: true };
    const [start, end] = await Promise.all([
      this.client.campaign.findFirst({ where: { ...where, startsAt: { gt: at } }, orderBy: { startsAt: "asc" }, select: { startsAt: true } }),
      this.client.campaign.findFirst({ where: { ...where, endsAt: { gt: at } }, orderBy: { endsAt: "asc" }, select: { endsAt: true } }),
    ]);
    const bounds = [start?.startsAt, end?.endsAt].filter((bound): bound is Date => bound !== undefined);
    return bounds.sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  }
}
