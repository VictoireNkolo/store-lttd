import { z } from "zod";
import { MAX_BULK_ITEMS, type BulkResult } from "@/shared/kernel/bulk";

export type BulkOutcome = { ok?: string; error?: string };

// What a bulk request must look like: a listed action and 1 to 100 identifiers (never trust the client's list).
export function bulkRequestSchema<const A extends readonly [string, ...string[]]>(actions: A) {
  return z.object({ action: z.enum(actions), ids: z.array(z.string().min(1).max(64)).min(1).max(MAX_BULK_ITEMS) });
}

export type BulkMessages = {
  // `{count}` is the number of items done.
  done: Record<string, string>;
  // `{count}` and `{names}`.
  failed: string;
  // By error code; `{name}` is the item. An unknown code falls back to the name alone.
  failedReason: Record<string, string>;
};

// What a bulk action tells the person: what was done and which items were refused and why (BO-03.2).
export function bulkOutcome(action: string, result: BulkResult, messages: BulkMessages): BulkOutcome {
  const names = result.failed.map((item) => (messages.failedReason[item.code] ?? "{name}").replace("{name}", () => item.name)).join(", ");
  return {
    ok: result.done.length > 0 ? messages.done[action]?.replace("{count}", String(result.done.length)) : undefined,
    error: result.failed.length > 0 ? messages.failed.replace("{count}", String(result.failed.length)).replace("{names}", () => names) : undefined,
  };
}
