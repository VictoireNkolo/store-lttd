"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { adminTrash } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { RestoreBlocked } from "@/shared/kernel/trash-bin";
import { logger } from "@/shared/logging/logger";

export type RestoreResult = { ok?: string; error?: string };

const requestSchema = z.object({ kind: z.string().min(1).max(40), id: z.string().min(1).max(64) });

// Brings an item back from the trash (BO-03.4), unless it depends on another one that is still in the trash. The
// right to manage the module of the item is checked here, on the server, whatever the screen showed.
export async function restoreTrashedItemAction(kind: string, id: string): Promise<RestoreResult> {
  const text = getMessages().adminShell.trash;
  const parsed = requestSchema.safeParse({ kind, id });
  const permission = parsed.success ? adminTrash.permissionOf(parsed.data.kind) : null;
  if (!parsed.success || !permission) return { error: getMessages().admin.common.invalid };
  const actor = await requireAdminPermission(permission, "manage");

  try {
    const { name, hidden } = await adminTrash.restore(actor, parsed.data.kind, parsed.data.id);
    const { tags, paths } = adminTrash.refreshOf(parsed.data.kind);
    for (const tag of tags) revalidateTag(tag);
    for (const path of [...paths, "/admin/corbeille"]) revalidatePath(path);
    const messages = hidden ? { ...text.restoredHiddenBy } : { ...text.restoredBy };
    const template = (messages as Record<string, string>)[parsed.data.kind] ?? (hidden ? text.restoredHidden : text.restored);
    return { ok: template.replace("{name}", name) };
  } catch (error) {
    if (error instanceof RestoreBlocked) {
      const reasons = text.blocked as Record<string, string>;
      return { error: `${text.blockedTitle} ${error.blocks.map((block) => (reasons[block.code] ?? "{name}").replace("{name}", block.name)).join(" ; ")}.` };
    }
    if (error instanceof Error && "code" in error && error.code === "NOT_FOUND") return { error: text.notFound };
    logger.error({ err: error }, "trash restoration failed");
    return { error: getMessages().admin.common.unexpected };
  }
}
