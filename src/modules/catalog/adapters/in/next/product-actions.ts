"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { catalog, pricing } from "@/composition-root";
import { CAMPAIGNS_REFRESH } from "@/modules/campaigns/ports/refresh-targets";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { InvalidCategoryAssignment, InvalidSuggestions, ProductNotPublishable } from "../../../application/catalog-errors";
import { VariantOrdered } from "../../../application/product-admin";
import { MAX_SUGGESTIONS } from "../../../application/product-suggestions";
import type { PublicationIssue } from "../../../application/publication-check";
import { colorMediaSchema, generateVariantsSchema, pricePreviewSchema, productFormSchema, productFormValues, statusChangeSchema, stockUpdateSchema, suggestionsSchema, toProductDraft, variantDetailsSchema, variantIdentitySchema } from "../product-schemas";

export type ActionResult = { ok?: string; error?: string; issues?: string[]; fieldErrors?: Record<string, string> };

const text = () => getMessages().admin.products;

// Storefront pages are cached by tags (docs/commun/01 §6): a catalog write must refresh them.
function refreshStorefront(): void {
  revalidateTag("products");
  revalidatePath("/admin/produits");
}

function describeIssues(issues: PublicationIssue[]): string[] {
  return issues.map((issue) =>
    issue.code === "missingCategory" ? text().issues.missingCategory.replace("{type}", issue.typeName) : text().issues[issue.code],
  );
}

function errorResult(error: unknown): ActionResult {
  if (error instanceof ProductNotPublishable) return { error: text().notPublishable, issues: describeIssues(error.issues) };
  if (error instanceof VariantOrdered) return { error: text().errors.VARIANT_ORDERED.replace("{count}", String(error.count)) };
  if (error instanceof InvalidSuggestions) return { error: text().suggestions.errors[error.reason].replace("{max}", String(MAX_SUGGESTIONS)) };
  if (error instanceof InvalidCategoryAssignment) return { error: text().errors.INVALID_CATEGORY_ASSIGNMENT.replace("{type}", error.typeName) };
  if (error instanceof DomainError) {
    const known = text().errors[errorMessageCode(error) as keyof ReturnType<typeof text>["errors"]];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "catalog action failed");
  return { error: getMessages().admin.common.unexpected };
}

export async function saveProductAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const productId = typeof formData.get("productId") === "string" && formData.get("productId") !== "" ? String(formData.get("productId")) : null;

  const parsed = productFormSchema.safeParse(productFormValues(formData));
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), getMessages().admin.common.invalid]));
    return { error: getMessages().admin.common.invalid, fieldErrors };
  }

  let savedId: string;
  try {
    savedId = (await catalog.saveProduct.execute({ actor, productId, draft: toProductDraft(parsed.data) })).productId;
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  if (!productId) redirect(`/admin/produits/${savedId}?cree=1`);
  return { ok: getMessages().admin.common.saved };
}

export async function changeProductStatusAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = statusChangeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    await catalog.changeProductStatus.execute({ actor, productId: parsed.data.productId, status: parsed.data.status });
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  revalidatePath(`/admin/produits/${parsed.data.productId}`);
  return { ok: text()[parsed.data.status] };
}

export async function updateVariantStockAction(input: { productId: string; variantId: string; stock: number; enabled: boolean }): Promise<ActionResult> {
  const actor = await requireAdminPermission("stock", "manage");
  const parsed = stockUpdateSchema.safeParse(input);
  if (!parsed.success) return { error: text().errors.INVALID_STOCK };

  try {
    await catalog.updateVariantStock.execute({ actor, ...parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  return { ok: text().stockSaved };
}

// Images of one color, chosen in the media picker (BO-07 §5): the first image of the first color is the main image.
export async function setColorMediaAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = colorMediaSchema.safeParse({ productId: formData.get("productId"), colorId: formData.get("colorId"), mediaIds: formData.getAll("mediaIds") });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    await catalog.setProductColorMedia.execute({ actor, ...parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  revalidatePath(`/admin/produits/${parsed.data.productId}`);
  return { ok: getMessages().admin.common.saved };
}

export async function generateVariantsAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = generateVariantsSchema.safeParse({ productId: formData.get("productId"), colorIds: formData.getAll("colorIds") });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    const { created } = await catalog.generateProductVariants.execute({ actor, ...parsed.data });
    refreshStorefront();
    revalidatePath(`/admin/produits/${parsed.data.productId}`);
    return { ok: text().variantsGenerated.replace("{count}", String(created)) };
  } catch (error) {
    return errorResult(error);
  }
}

// The message names the field in error: the SKU first, then the price.
function variantFieldError(fields: (PropertyKey | undefined)[]): string {
  if (fields.includes("sku")) return text().errors.INVALID_SKU;
  if (fields.includes("price")) return text().errors.INVALID_VARIANT_PRICE;
  return getMessages().admin.common.invalid;
}

// SKU and specific price of one variant (BO-05 §7): a `products` right, the order manager only edits the stock grid.
export async function updateVariantDetailsAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = variantDetailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: variantFieldError(parsed.error.issues.map((issue) => issue.path[0])) };

  try {
    await catalog.updateVariantDetails.execute({ actor, ...parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  revalidatePath(`/admin/produits/${parsed.data.productId}`);
  return { ok: getMessages().admin.common.saved };
}

// Deletes a combination that no order references (BO-05 §7).
export async function deleteVariantAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = variantIdentitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  let cleanedCampaigns: number;
  let deactivatedCampaigns: number;
  try {
    ({ cleanedCampaigns, deactivatedCampaigns } = await catalog.deleteProductVariant.execute({ actor, ...parsed.data }));
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  if (cleanedCampaigns > 0) {
    for (const tag of CAMPAIGNS_REFRESH.tags) revalidateTag(tag);
    for (const path of CAMPAIGNS_REFRESH.paths) revalidatePath(path);
  }
  revalidatePath(`/admin/produits/${parsed.data.productId}`);
  // The team learns at once that a campaign lost its last target (decision of 17 Dec 2026).
  return { ok: deactivatedCampaigns > 0 ? text().variants.deletedWithDeactivation.replace("{count}", String(deactivatedCampaigns)) : text().variants.deleted };
}

export type PricePreview = { referencePrice: number; displayPrice: number; discountPercent: number | null; campaignName: string | null; campaignEndsAt: string | null };

// Displayed price of the reference price being typed in the editor (BO-05 §6): computed by the campaigns port on the
// server, never in the browser. Read only, nothing is stored.
export async function previewDisplayPriceAction(input: { productId: string; basePrice: number }): Promise<PricePreview | null> {
  await requireAdminPermission("products", "read");
  const parsed = pricePreviewSchema.safeParse(input);
  if (!parsed.success) return null;
  const [price] = await pricing.display.previewPrices([{ productId: parsed.data.productId, referencePrice: parsed.data.basePrice }]);
  if (!price) return null;
  return {
    referencePrice: price.referencePrice,
    displayPrice: price.displayPrice,
    discountPercent: price.discountPercent,
    campaignName: price.campaign?.name ?? null,
    campaignEndsAt: price.campaign?.endsAt?.toISOString() ?? null,
  };
}

// Hand-picked suggestions of the product modal (decision of 12 Dec 2026): same permission as editing the product.
export async function setSuggestionsAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = suggestionsSchema.safeParse({ productId: formData.get("productId"), suggestedProductIds: formData.getAll("suggestedProductIds") });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    await catalog.setProductSuggestions.execute({ actor, ...parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  revalidatePath(`/admin/produits/${parsed.data.productId}`);
  return { ok: text().suggestions.saved };
}
