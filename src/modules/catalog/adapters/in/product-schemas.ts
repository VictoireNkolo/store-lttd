import { z } from "zod";
import { EMPTY_RICH_DOC, type RichDoc } from "@/shared/kernel/rich-text";
import type { ProductDraft } from "../../application/product";
import { MAX_SUGGESTIONS } from "../../application/product-suggestions";
import { MAX_LOW_STOCK_THRESHOLD, MAX_SKU_LENGTH, MAX_VARIANT_PRICE } from "../../application/product-admin";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value));

// The Tiptap document travels as JSON in a hidden field; the server sanitizes it (SaveProduct).
const MAX_DESCRIPTION_LENGTH = 50_000;
const richDescription = z
  .string()
  .max(MAX_DESCRIPTION_LENGTH)
  .transform((value, context) => {
    if (value.trim() === "") return EMPTY_RICH_DOC;
    try {
      return JSON.parse(value) as RichDoc;
    } catch {
      context.addIssue({ code: "custom", message: "invalid rich text" });
      return z.NEVER;
    }
  });

export const productFormSchema = z.object({
  name: z.string().trim().min(2).max(160),
  ref: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(120),
  shortDescription: z.string().trim().max(240),
  description: richDescription,
  brandId: z.string().min(1),
  seriesId: optionalText(64),
  categoryIds: z.array(z.string().min(1)).max(50),
  attributes: z.record(z.string(), z.string().trim().max(500)),
  basePrice: z.coerce.number().int().positive().max(100_000_000),
  sizeChartId: z.string().min(1),
  availability: z.enum(["available", "comingSoon", "unavailable"]),
  newOverride: z.enum(["auto", "yes", "no"]),
  bestSeller: z.boolean(),
  staffPick: z.boolean(),
  lowStockThreshold: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(z.number().int().min(0).max(MAX_LOW_STOCK_THRESHOLD).nullable()),
  publishAt: z
    .string()
    .trim()
    .transform((value, context) => {
      if (value === "") return null;
      const date = new Date(`${value}:00+01:00`);
      if (Number.isNaN(date.getTime())) {
        context.addIssue({ code: "custom", message: "invalid date" });
        return z.NEVER;
      }
      return date;
    }),
  seoTitle: optionalText(60),
  seoDescription: optionalText(160),
  seoImageId: z.string().trim().max(64).transform((value) => value || null),
});

// FormData → plain object: repeated category fields, attr.<key> inputs, checkboxes.
export function productFormValues(formData: FormData) {
  const attributes: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("attr.") && typeof value === "string" && value.trim() !== "") attributes[key.slice(5)] = value;
  }
  return {
    name: formData.get("name") ?? "",
    ref: formData.get("ref") ?? "",
    slug: formData.get("slug") ?? "",
    shortDescription: formData.get("shortDescription") ?? "",
    description: formData.get("description") ?? "",
    brandId: formData.get("brandId") ?? "",
    seriesId: formData.get("seriesId") ?? "",
    categoryIds: formData.getAll("categoryIds").filter((value): value is string => typeof value === "string"),
    attributes,
    basePrice: formData.get("basePrice") ?? "",
    sizeChartId: formData.get("sizeChartId") ?? "",
    availability: formData.get("availability") ?? "available",
    newOverride: formData.get("newOverride") ?? "auto",
    bestSeller: formData.get("bestSeller") === "on",
    staffPick: formData.get("staffPick") === "on",
    publishAt: formData.get("publishAt") ?? "",
    lowStockThreshold: formData.get("lowStockThreshold") ?? "",
    seoTitle: formData.get("seoTitle") ?? "",
    seoDescription: formData.get("seoDescription") ?? "",
    seoImageId: formData.get("seoImageId") ?? "",
  };
}

export function toProductDraft(values: z.infer<typeof productFormSchema>): ProductDraft {
  return values;
}

export const stockUpdateSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  enabled: z.boolean(),
});

export const variantIdentitySchema = z.object({
  productId: z.string().min(1).max(64),
  variantId: z.string().min(1).max(64),
});

// The SKU format and the price bounds are checked again by UpdateVariantDetails.
export const variantDetailsSchema = variantIdentitySchema.extend({
  sku: z.string().trim().min(1).max(MAX_SKU_LENGTH),
  price: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .pipe(z.number().int().positive().max(MAX_VARIANT_PRICE).nullable()),
});

export const pricePreviewSchema = z.object({
  productId: z.string().min(1).max(64),
  basePrice: z.number().int().positive().max(100_000_000),
});

export const statusChangeSchema = z.object({
  productId: z.string().min(1),
  status: z.enum(["draft", "published", "hidden", "archived"]),
});

export const colorMediaSchema = z.object({
  productId: z.string().min(1),
  colorId: z.string().min(1),
  mediaIds: z.array(z.string().min(1).max(64)).max(50),
});

// Self-suggestion and duplicates are refused by SetProductSuggestions, which names the reason.
export const suggestionsSchema = z.object({
  productId: z.string().min(1),
  suggestedProductIds: z.array(z.string().min(1).max(64)).max(MAX_SUGGESTIONS),
});

export const generateVariantsSchema = z.object({
  productId: z.string().min(1),
  colorIds: z.array(z.string().min(1)).min(1).max(50),
});
