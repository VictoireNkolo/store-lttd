import { z } from "zod";
import { MAX_CART_LINES, MAX_LINE_QUANTITY } from "../../application/verify-cart";

// Prices are not part of the schemas: whatever the browser sends about prices is never read.
const cartLine = z.object({ variantId: z.string().trim().min(1).max(64), quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY) });

export const cartVerifySchema = z.object({
  lines: z.array(cartLine).max(MAX_CART_LINES),
  fulfillment: z.object({ mode: z.enum(["delivery", "pickup"]), zoneId: z.string().trim().max(64).nullable() }).optional(),
});

const utmValue = z.string().trim().max(100);

export const submitOrderSchema = z.object({
  lines: z.array(cartLine).min(1).max(MAX_CART_LINES),
  customer: z.object({
    name: z.string().trim().max(120),
    phone: z.string().trim().max(40),
    email: z.string().trim().max(160).default(""),
  }),
  fulfillment: z.object({
    mode: z.enum(["delivery", "pickup"]),
    zoneId: z.string().trim().max(64).nullable().default(null),
    address: z.string().trim().max(300).default(""),
  }),
  customerNote: z.string().trim().max(1_000).default(""),
  idempotencyKey: z.string().trim().min(8).max(100).nullable().default(null),
  utm: z.record(z.string().max(40), utmValue).nullable().default(null),
  // Anti-spam (security skill): a field hidden from people, and the time the form was shown.
  website: z.string().max(200).default(""),
  startedAt: z.number().int().nonnegative(),
});

export type SubmitOrderBody = z.infer<typeof submitOrderSchema>;

// Only the utm_* keys are kept (statistics by network, docs/commun/02 §4).
export function pickUtm(utm: Record<string, string> | null): Record<string, string> | null {
  if (!utm) return null;
  const kept = Object.entries(utm).filter(([key, value]) => /^utm_[a-z]+$/.test(key) && value !== "");
  return kept.length > 0 ? Object.fromEntries(kept.slice(0, 5)) : null;
}
