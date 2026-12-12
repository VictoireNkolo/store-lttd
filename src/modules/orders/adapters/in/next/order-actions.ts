"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { orders } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { InsufficientStock, ORDER_STATUSES } from "../../../application/order";

export type OrderActionResult = { ok?: string; error?: string; details?: string[] };

const text = () => getMessages().commerce.admin.orders;
const field = (data: FormData, name: string) => (typeof data.get(name) === "string" ? String(data.get(name)) : "");
const orderId = z.string().trim().min(1).max(64);

function errorResult(error: unknown): OrderActionResult {
  if (error instanceof InsufficientStock) {
    return {
      error: text().errors.INSUFFICIENT_STOCK,
      details: error.lines.map((line) =>
        text()
          .stockLine.replace("{name}", line.productName)
          .replace("{color}", line.color)
          .replace("{size}", line.size)
          .replace("{requested}", String(line.requested))
          .replace("{available}", String(line.available)),
      ),
    };
  }
  if (error instanceof DomainError) {
    const known = text().errors[error.code as keyof ReturnType<typeof text>["errors"]];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "order action failed");
  return { error: getMessages().admin.common.unexpected };
}

// Confirming or cancelling moves the stock: the storefront availability must follow.
function refresh(id: string): void {
  revalidatePath("/admin/commandes");
  revalidatePath(`/admin/commandes/${id}`);
  revalidatePath("/admin");
}

export async function changeOrderStatusAction(_previous: OrderActionResult, data: FormData): Promise<OrderActionResult> {
  const actor = await requireAdminPermission("orders", "manage");
  const parsed = z.object({ orderId, status: z.enum(ORDER_STATUSES), note: z.string().trim().max(500) }).safeParse({ orderId: field(data, "orderId"), status: field(data, "status"), note: field(data, "note") });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    await orders.changeStatus.execute({ actor: { userId: actor.userId, name: actor.name }, orderId: parsed.data.orderId, status: parsed.data.status, note: parsed.data.note || null });
  } catch (error) {
    return errorResult(error);
  }
  revalidateTag("products");
  refresh(parsed.data.orderId);
  return { ok: text().statusChanged };
}

const QUANTITY_PREFIX = "quantity_";

export async function adjustOrderAction(_previous: OrderActionResult, data: FormData): Promise<OrderActionResult> {
  const actor = await requireAdminPermission("orders", "manage");
  const quantities: Record<string, number> = {};
  for (const [name, value] of data.entries()) {
    if (name.startsWith(QUANTITY_PREFIX) && typeof value === "string") quantities[name.slice(QUANTITY_PREFIX.length)] = Number(value);
  }
  const fee = field(data, "deliveryFee").trim();
  const parsed = z
    .object({ orderId, deliveryFee: z.number().int().min(0).max(10_000_000).nullable(), quantities: z.record(z.string().max(64), z.number().int().min(0).max(99)) })
    .safeParse({ orderId: field(data, "orderId"), deliveryFee: fee === "" ? null : Number(fee), quantities });
  if (!parsed.success) return { error: text().errors.INVALID_ADJUSTMENT };
  try {
    await orders.adjust.execute({ actor: { userId: actor.userId, name: actor.name }, ...parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refresh(parsed.data.orderId);
  return { ok: text().adjusted };
}

export async function saveInternalNoteAction(_previous: OrderActionResult, data: FormData): Promise<OrderActionResult> {
  const actor = await requireAdminPermission("orders", "manage");
  const parsed = z.object({ orderId, internalNote: z.string().max(2_000) }).safeParse({ orderId: field(data, "orderId"), internalNote: field(data, "internalNote") });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    await orders.saveInternalNote.execute({ actor: { userId: actor.userId, name: actor.name }, ...parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refresh(parsed.data.orderId);
  return { ok: text().noteSaved };
}
