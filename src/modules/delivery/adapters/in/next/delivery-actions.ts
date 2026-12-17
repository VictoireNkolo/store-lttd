"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { delivery } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { DELIVERY_REFRESH } from "../../../ports/refresh-targets";

export type DeliveryActionResult = { ok?: string; error?: string };

const text = () => getMessages().commerce.admin.delivery;

const optionalFee = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === "") return null;
    const fee = Number(value);
    if (!Number.isInteger(fee) || fee < 0) context.addIssue({ code: "custom", message: "fee" });
    return fee;
  });

const zoneSchema = z.object({
  zoneId: z.string().trim().max(64).optional(),
  name: z.string().trim().min(1).max(80),
  fee: optionalFee,
  leadTime: z.string().trim().max(40),
  status: z.enum(["draft", "published", "hidden", "archived"]),
  position: z.coerce.number().int().min(0).max(1_000),
});

const optionsSchema = z.object({
  deliveryEnabled: z.boolean(),
  pickupEnabled: z.boolean(),
  pickupAddress: z.string().trim().max(200),
  emailRequired: z.boolean(),
  addressRequired: z.boolean(),
  checkoutNotice: z.string().trim().max(600),
  cartReassurance: z.string().trim().max(400),
  confirmationTitle: z.string().trim().min(1).max(80),
  confirmationLabel: z.string().trim().min(1).max(120),
  confirmationText: z.string().trim().min(1).max(400),
});

const field = (data: FormData, name: string) => (typeof data.get(name) === "string" ? String(data.get(name)) : "");

// The checkout reads the zones and the modes at each request; the "Livraison et retours" page uses the tag.
function refresh(): void {
  for (const tag of DELIVERY_REFRESH.tags) revalidateTag(tag);
  for (const path of DELIVERY_REFRESH.paths) revalidatePath(path);
}

function errorResult(error: unknown): DeliveryActionResult {
  if (error instanceof DomainError) {
    const known = text().errors[error.code as keyof ReturnType<typeof text>["errors"]];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "delivery action failed");
  return { error: getMessages().admin.common.unexpected };
}

export async function saveZoneAction(_previous: DeliveryActionResult, data: FormData): Promise<DeliveryActionResult> {
  const actor = await requireAdminPermission("delivery", "manage");
  const parsed = zoneSchema.safeParse({
    zoneId: field(data, "zoneId") || undefined,
    name: field(data, "name"),
    fee: field(data, "fee"),
    leadTime: field(data, "leadTime"),
    status: field(data, "status") || "published",
    position: field(data, "position") || "0",
  });
  if (!parsed.success) return { error: parsed.error.issues.some((issue) => issue.path[0] === "fee") ? text().errors.INVALID_FEE : getMessages().admin.common.invalid };
  const { zoneId, ...draft } = parsed.data;
  try {
    await delivery.saveZone.execute({ actor, zoneId: zoneId ?? null, draft });
  } catch (error) {
    return errorResult(error);
  }
  refresh();
  return { ok: text().zoneSaved };
}

export async function deleteZoneAction(_previous: DeliveryActionResult, data: FormData): Promise<DeliveryActionResult> {
  const actor = await requireAdminPermission("delivery", "manage");
  const zoneId = field(data, "zoneId");
  if (!zoneId) return { error: getMessages().admin.common.invalid };
  try {
    await delivery.deleteZone.execute({ actor, zoneId });
  } catch (error) {
    return errorResult(error);
  }
  refresh();
  return { ok: text().zoneDeleted };
}

export async function saveDeliveryOptionsAction(_previous: DeliveryActionResult, data: FormData): Promise<DeliveryActionResult> {
  const actor = await requireAdminPermission("delivery", "manage");
  const parsed = optionsSchema.safeParse({
    deliveryEnabled: data.get("deliveryEnabled") === "on",
    pickupEnabled: data.get("pickupEnabled") === "on",
    pickupAddress: field(data, "pickupAddress"),
    emailRequired: data.get("emailRequired") === "on",
    addressRequired: data.get("addressRequired") === "on",
    checkoutNotice: field(data, "checkoutNotice"),
    cartReassurance: field(data, "cartReassurance"),
    confirmationTitle: field(data, "confirmationTitle"),
    confirmationLabel: field(data, "confirmationLabel"),
    confirmationText: field(data, "confirmationText"),
  });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    await delivery.saveOptions.execute({ actor, options: parsed.data });
  } catch (error) {
    return errorResult(error);
  }
  refresh();
  return { ok: getMessages().admin.common.saved };
}
