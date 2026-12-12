import type { Campaign, CampaignDraft, PricingRule } from "../application/campaign";

// Right-hand port of the campaigns module. Deleted campaigns are never returned.
export interface CampaignRepository {
  // Enabled campaigns whose period contains `at`.
  activeRules(at: Date): Promise<PricingRule[]>;
  // Enabled campaigns that are not over at `at` (scheduled or active), for overlap checks.
  upcomingRules(at: Date): Promise<PricingRule[]>;
  list(): Promise<Campaign[]>;
  findById(id: string): Promise<Campaign | null>;
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  create(draft: CampaignDraft, actorId: string): Promise<string>;
  update(id: string, draft: CampaignDraft, actorId: string): Promise<void>;
  softDelete(id: string, actorId: string): Promise<void>;
  // First start or end of an enabled campaign strictly after `at` (cache bound, docs/commun/01 §6).
  nextBoundaryAfter(at: Date): Promise<Date | null>;
}
