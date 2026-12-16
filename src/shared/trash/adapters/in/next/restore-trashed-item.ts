import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { getMessages } from "@/shared/i18n/messages";
import { RestoreBlocked, TrashItemNotFound, type RestoreOutcome } from "@/shared/kernel/trash-bin";
import { logger } from "@/shared/logging/logger";
import type { TrashRegistry } from "../../../trash-registry";

export type RestoreResult = { ok?: string; error?: string };

const requestSchema = z.object({ kind: z.string().min(1).max(40), id: z.string().min(1).max(64) });

type Dependencies<P extends string> = {
  registry: Pick<TrashRegistry<P>, "permissionOf" | "restore" | "refreshOf">;
  // Session and right to manage the permission, checked by the host application (it refuses with a 403).
  authorize(permission: P): Promise<{ userId: string }>;
};

// Brings an item back from the trash (BO-03.4): validates the request, checks the right to manage the module of the
// item on the server, restores, refreshes the module's caches and turns the outcome into the message to show.
export async function restoreTrashedItem<P extends string>(deps: Dependencies<P>, kind: string, id: string): Promise<RestoreResult> {
  const text = getMessages().adminShell.trash;
  const parsed = requestSchema.safeParse({ kind, id });
  const permission = parsed.success ? deps.registry.permissionOf(parsed.data.kind) : null;
  if (!parsed.success || !permission) return { error: getMessages().admin.common.invalid };
  const actor = await deps.authorize(permission);

  try {
    const outcome = await deps.registry.restore(actor, parsed.data.kind, parsed.data.id);
    const { tags, paths } = deps.registry.refreshOf(parsed.data.kind);
    for (const tag of tags) revalidateTag(tag);
    for (const path of paths) revalidatePath(path);
    return { ok: successMessage(parsed.data.kind, outcome) };
  } catch (error) {
    if (error instanceof RestoreBlocked) {
      const reasons = text.blocked as Record<string, string>;
      return { error: `${text.blockedTitle} ${error.blocks.map((block) => (reasons[block.code] ?? "{name}").replace("{name}", block.name)).join(" ; ")}.` };
    }
    if (error instanceof TrashItemNotFound || (error instanceof Error && "code" in error && error.code === "NOT_FOUND")) return { error: text.notFound };
    logger.error({ err: error }, "trash restoration failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

function successMessage(kind: string, outcome: RestoreOutcome): string {
  const text = getMessages().adminShell.trash;
  const byKind = (outcome.hidden ? text.restoredHiddenBy : text.restoredBy) as Record<string, string>;
  return (byKind[kind] ?? (outcome.hidden ? text.restoredHidden : text.restored)).replace("{name}", outcome.name);
}
