import { z } from "zod";
import { slugify } from "@/shared/kernel/slug";
import { fromDoualaInput } from "@/shared/kernel/douala-time";
import { CAMPAIGN_KINDS, CAMPAIGN_SCOPES, DISCOUNT_TYPES, type CampaignDraft } from "../../application/campaign";

const FIXED_PRICE_PREFIX = "fixedPrice_";
const id = z.string().trim().min(1).max(64);
const optionalText = (max: number) => z.string().trim().max(max).default("");
const dateTime = z.string().transform((value, context) => {
  const date = fromDoualaInput(value);
  if (!date) context.addIssue({ code: "custom", message: "invalid date" });
  return date ?? new Date(0);
});

export const campaignFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(120).default(""),
  kind: z.enum(CAMPAIGN_KINDS),
  discountType: z.enum(DISCOUNT_TYPES),
  value: z.coerce.number().int().min(0).max(10_000_000).default(0),
  scope: z.enum(CAMPAIGN_SCOPES),
  targetIds: z.array(id).max(2_000),
  excludedProductIds: z.array(id).max(2_000),
  fixedPrices: z.record(id, z.number().int().min(1).max(10_000_000)),
  startsAt: dateTime,
  endsAt: dateTime,
  priority: z.coerce.number().int().min(-1_000).max(1_000).default(0),
  enabled: z.boolean(),
  badgeLabel: optionalText(20),
  intro: optionalText(600),
  bannerId: id.nullable(),
  mobileBannerId: id.nullable(),
  showInMenu: z.boolean(),
  showCountdown: z.boolean(),
  showInAnnouncementBar: z.boolean(),
  announcementText: optionalText(110),
  seoTitle: optionalText(60),
  seoDescription: optionalText(160),
  seoImageId: id.nullable(),
});

const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value : undefined;
};

const checked = (data: FormData, name: string) => data.get(name) === "on";

// Explicit list of the fields read from the form (no mass assignment); the fixed prices come from
// `fixedPrice_<productId>` inputs, empty = not discounted.
export function campaignFormValues(data: FormData) {
  const fixedPrices: Record<string, number> = {};
  for (const [name, value] of data.entries()) {
    if (!name.startsWith(FIXED_PRICE_PREFIX) || typeof value !== "string" || value.trim() === "") continue;
    fixedPrices[name.slice(FIXED_PRICE_PREFIX.length)] = Number(value);
  }
  return {
    name: text(data, "name"),
    slug: text(data, "slug"),
    kind: text(data, "kind"),
    discountType: text(data, "discountType"),
    value: text(data, "value") || undefined,
    scope: text(data, "scope"),
    targetIds: data.getAll("targetIds").filter((value) => typeof value === "string"),
    excludedProductIds: data.getAll("excludedProductIds").filter((value) => typeof value === "string"),
    fixedPrices,
    startsAt: text(data, "startsAt"),
    endsAt: text(data, "endsAt"),
    priority: text(data, "priority") || undefined,
    enabled: checked(data, "enabled"),
    badgeLabel: text(data, "badgeLabel"),
    intro: text(data, "intro"),
    bannerId: text(data, "bannerId") || null,
    mobileBannerId: text(data, "mobileBannerId") || null,
    showInMenu: checked(data, "showInMenu"),
    showCountdown: checked(data, "showCountdown"),
    showInAnnouncementBar: checked(data, "showInAnnouncementBar"),
    announcementText: text(data, "announcementText"),
    seoTitle: text(data, "seoTitle"),
    seoDescription: text(data, "seoDescription"),
    seoImageId: text(data, "seoImageId") || null,
  };
}

export function toCampaignDraft(values: z.infer<typeof campaignFormSchema>): CampaignDraft {
  return {
    ...values,
    slug: slugify(values.slug || values.name),
    targetIds: values.scope === "all" ? [] : values.targetIds,
    fixedPrices: values.discountType === "fixedPrice" ? values.fixedPrices : {},
    seoTitle: values.seoTitle || null,
    seoDescription: values.seoDescription || null,
  };
}

export { FIXED_PRICE_PREFIX };
