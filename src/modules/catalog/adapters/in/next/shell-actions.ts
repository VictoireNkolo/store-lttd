"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { catalogShell } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { RestoreBlocked } from "../../../application/catalog-trash";
import { BULK_ACTIONS, MAX_BULK_ITEMS, type BulkAction } from "../../../application/product-bulk";
import type { TrashKind } from "../../../ports/catalog-trash";
import type { PermissionKeyForAudit } from "../../../application/taxonomy-audit";

export type ShellResult = { ok?: string; error?: string; productId?: string };

const text = () => getMessages().adminShell;

// Journal module and permission of each kind of item (docs/back-office/02): restoring needs the right to manage it.
const PERMISSION: Record<TrashKind, PermissionKeyForAudit> = { product: "products", series: "series", brand: "series", category: "categories", categoryType: "categories" };
const TRASH_KINDS = Object.keys(PERMISSION) as [TrashKind, ...TrashKind[]];

// Storefront pages are cached by tags (docs/commun/01 §6): a catalog write must refresh them.
function refreshCatalog(): void {
  for (const tag of ["products", "categories", "menus", "home", "series", "brands"]) revalidateTag(tag);
  revalidatePath("/admin/produits");
  revalidatePath("/admin/corbeille");
}

// Publish, hide, archive or delete several products (BO-03.2). Every request checks the right to manage products,
// and every product goes through the rules of a single action (publication check, journal).
export async function bulkProductsAction(action: BulkAction, productIds: string[]): Promise<ShellResult> {
  // The right comes first: a request without it learns nothing about the validation.
  const actor = await requireAdminPermission("products", "manage");
  const parsed = z.object({ action: z.enum(BULK_ACTIONS), ids: z.array(z.string().min(1)).min(1) }).safeParse({ action, ids: productIds });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  if (parsed.data.ids.length > MAX_BULK_ITEMS) return { error: text().products.bulk.tooMany.replace("{max}", String(MAX_BULK_ITEMS)) };

  try {
    const result = await catalogShell.bulkProducts.execute({ actor, action: parsed.data.action, productIds: parsed.data.ids });
    refreshCatalog();
    const bulk = text().products.bulk;
    const reasons = bulk.failedReason as Record<string, string>;
    const failed = result.failed.map((item) => (reasons[item.code] ?? "{name}").replace("{name}", item.name)).join(", ");
    return {
      ok: result.done.length > 0 ? bulk.done[parsed.data.action].replace("{count}", String(result.done.length)) : undefined,
      error: result.failed.length > 0 ? bulk.failed.replace("{count}", String(result.failed.length)).replace("{names}", failed) : undefined,
    };
  } catch (error) {
    logger.error({ err: error }, "bulk product action failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

// Copy of a product, created as a draft (BO-03.6).
export async function duplicateProductAction(productId: string): Promise<ShellResult> {
  const actor = await requireAdminPermission("products", "manage");
  const parsed = z.string().min(1).safeParse(productId);
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    const { productId: copyId } = await catalogShell.duplicateProduct.execute({ actor, productId: parsed.data, copyWord: text().products.duplicate.copyWord });
    refreshCatalog();
    return { ok: text().products.duplicate.done, productId: copyId };
  } catch (error) {
    if (!(error instanceof DomainError)) logger.error({ err: error }, "product duplication failed");
    return { error: text().products.duplicate.failed };
  }
}

// Brings an item back from the trash (BO-03.4), unless it depends on another one that is still in the trash.
export async function restoreTrashedItemAction(kind: TrashKind, id: string): Promise<ShellResult> {
  const kindParsed = z.enum(TRASH_KINDS).safeParse(kind);
  if (!kindParsed.success) return { error: getMessages().admin.common.invalid };
  const actor = await requireAdminPermission(PERMISSION[kindParsed.data], "manage");
  const parsed = z.string().min(1).safeParse(id);
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  const trash = text().trash;

  try {
    const { name, hidden } = await catalogShell.restore(actor, kindParsed.data, parsed.data);
    refreshCatalog();
    return { ok: (hidden ? trash.restoredHidden : trash.restored).replace("{name}", name) };
  } catch (error) {
    if (error instanceof RestoreBlocked) {
      return { error: `${trash.blockedTitle} ${error.blocks.map((block) => trash.blocked[block.code].replace("{name}", block.name)).join(" ; ")}.` };
    }
    if (error instanceof DomainError && error.code === "NOT_FOUND") return { error: trash.notFound };
    logger.error({ err: error }, "trash restoration failed");
    return { error: getMessages().admin.common.unexpected };
  }
}
