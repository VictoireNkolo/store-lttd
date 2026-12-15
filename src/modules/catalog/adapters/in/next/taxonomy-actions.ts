"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { catalog } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { DeletionBlocked } from "../../../application/catalog-errors";
import type { TaxonomyEntity } from "../../../application/taxonomy";
import { AUDIT_MODULE } from "../../../application/taxonomy-audit";
import type { TaxonomyAdmin } from "../../../application/taxonomy-admin";
import { TAXONOMY_SCHEMAS, taxonomyEntitySchema } from "../taxonomy-schemas";

export type TaxonomyResult = { ok?: string; error?: string };

const SCREENS: Record<TaxonomyEntity, string> = {
  categoryType: "/admin/categories",
  category: "/admin/categories",
  brand: "/admin/series",
  series: "/admin/series",
  color: "/admin/referentiels",
  sizeChart: "/admin/referentiels",
  attribute: "/admin/referentiels",
};

const STOREFRONT_TAGS: Record<TaxonomyEntity, string[]> = {
  categoryType: ["categories", "menus", "home"],
  category: ["categories", "menus", "home"],
  brand: ["brands", "home"],
  series: ["series", "home"],
  color: ["products"],
  sizeChart: ["products"],
  attribute: ["products"],
};

function refresh(entity: TaxonomyEntity): void {
  for (const tag of STOREFRONT_TAGS[entity]) revalidateTag(tag);
  revalidatePath(SCREENS[entity]);
}

function failure(error: unknown): TaxonomyResult {
  const text = getMessages().admin.taxonomy;
  if (error instanceof DeletionBlocked) return { error: text.blocked[error.reason].replace("{count}", String(error.count)) };
  if (error instanceof DomainError && errorMessageCode(error) in text.errors) return { error: text.errors[errorMessageCode(error) as keyof typeof text.errors] };
  logger.error({ err: error }, "taxonomy action failed");
  return { error: getMessages().admin.common.unexpected };
}

function save(admin: TaxonomyAdmin, actor: { userId: string }, entity: TaxonomyEntity, id: string | null, values: unknown): Promise<string> {
  switch (entity) {
    case "categoryType":
      return admin.saveCategoryType(actor, id, TAXONOMY_SCHEMAS.categoryType.parse(values));
    case "category":
      return admin.saveCategory(actor, id, TAXONOMY_SCHEMAS.category.parse(values));
    case "brand":
      return admin.saveBrand(actor, id, TAXONOMY_SCHEMAS.brand.parse(values));
    case "series":
      return admin.saveSeries(actor, id, TAXONOMY_SCHEMAS.series.parse(values));
    case "color":
      return admin.saveColor(actor, id, TAXONOMY_SCHEMAS.color.parse(values));
    case "sizeChart":
      return admin.saveSizeChart(actor, id, TAXONOMY_SCHEMAS.sizeChart.parse(values));
    case "attribute":
      return admin.saveAttribute(actor, id, TAXONOMY_SCHEMAS.attribute.parse(values));
  }
}

export async function saveTaxonomyItemAction(_previous: TaxonomyResult, formData: FormData): Promise<TaxonomyResult> {
  const entity = taxonomyEntitySchema.safeParse(formData.get("entity"));
  if (!entity.success) return { error: getMessages().admin.common.invalid };
  const actor = await requireAdminPermission(AUDIT_MODULE[entity.data], "manage");

  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId !== "" ? rawId : null;
  const values = Object.fromEntries(formData);
  if (!TAXONOMY_SCHEMAS[entity.data].safeParse(values).success) return { error: getMessages().admin.common.invalid };

  try {
    await catalog.taxonomy((admin) => save(admin, actor, entity.data, id, values));
  } catch (error) {
    if (error instanceof z.ZodError) return { error: getMessages().admin.common.invalid };
    return failure(error);
  }
  refresh(entity.data);
  return { ok: getMessages().admin.taxonomy.saved };
}

// A category that still has products may hand them over to another category of its type first (BO-05 §2).
export async function deleteCategoryAction(_previous: TaxonomyResult, formData: FormData): Promise<TaxonomyResult> {
  const actor = await requireAdminPermission(AUDIT_MODULE.category, "manage");
  const parsed = z.object({ id: z.string().min(1).max(64), reassignTo: z.string().max(64).default("").transform((value) => value || null) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  let reassigned: number;
  try {
    ({ reassigned } = await catalog.taxonomy((admin) => admin.deleteCategory(actor, parsed.data.id, parsed.data.reassignTo)));
  } catch (error) {
    return failure(error);
  }
  refresh("category");
  if (reassigned > 0) revalidateTag("products");
  const text = getMessages().admin.taxonomy;
  return { ok: reassigned > 0 ? text.reassign.done.replace("{count}", String(reassigned)) : text.deleted };
}

export async function deleteTaxonomyItemAction(_previous: TaxonomyResult, formData: FormData): Promise<TaxonomyResult> {
  const parsed = z.object({ entity: taxonomyEntitySchema, id: z.string().min(1) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  const actor = await requireAdminPermission(AUDIT_MODULE[parsed.data.entity], "manage");

  try {
    await catalog.taxonomy((admin) => admin.delete(actor, parsed.data.entity, parsed.data.id));
  } catch (error) {
    return failure(error);
  }
  refresh(parsed.data.entity);
  return { ok: getMessages().admin.taxonomy.deleted };
}

// Order of the storefront (BO-03.2): the items of one list, from first to last. Saved right away.
export async function reorderTaxonomyItemsAction(entity: TaxonomyEntity, orderedIds: string[]): Promise<TaxonomyResult> {
  const parsed = z.object({ entity: taxonomyEntitySchema, ids: z.array(z.string().min(1)).min(1).max(500) }).safeParse({ entity, ids: orderedIds });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  const actor = await requireAdminPermission(AUDIT_MODULE[parsed.data.entity], "manage");

  try {
    await catalog.taxonomy((admin) => admin.reorder(actor, parsed.data.entity, parsed.data.ids));
  } catch (error) {
    return failure(error);
  }
  refresh(parsed.data.entity);
  return { ok: getMessages().adminShell.reorder.saved };
}
