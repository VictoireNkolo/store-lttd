import "server-only";
import { after } from "next/server";
import { media, orders } from "@/composition-root";
import { mustServeMaintenance } from "@/modules/settings/adapters/in/next/maintenance-gate";
import { readSessionToken } from "@/modules/identity/adapters/in/next/session-cookie";
import { readRequestContext } from "@/shared/http/request-context";
import { positiveIntegerSetting, RateLimiter } from "@/shared/http/rate-limiter";
import { isSameOrigin } from "@/shared/http/same-origin";
import { logger } from "@/shared/logging/logger";
import { InsufficientStock } from "../../../application/order";
import { CartNotValid, InvalidCustomerDetails, OrderingUnavailable } from "../../../application/submit-order";
import type { CartVerification } from "../../../application/verify-cart";
import { cartVerifySchema, pickUtm, submitOrderSchema } from "../order-schemas";

const MINUTE_MS = 60_000;
// Configurable so that a shop event (or the E2E suite) is not blocked; defaults from the security skill.
const orderLimiter = new RateLimiter(positiveIntegerSetting(process.env.ORDER_RATE_LIMIT, 10), 10 * MINUTE_MS);
const verifyLimiter = new RateLimiter(positiveIntegerSetting(process.env.CART_VERIFY_RATE_LIMIT, 120), MINUTE_MS);
// A person needs a few seconds to fill the form; a script does not wait.
const MINIMUM_FILL_MS = 3_000;

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

async function clientKey(): Promise<string> {
  return (await readRequestContext()).ip ?? "unknown";
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Images of the cart lines, as plain data for the browser.
async function withImages(verification: CartVerification) {
  const ids = [...new Set(verification.lines.flatMap((line) => (line.mainMediaId ? [line.mainMediaId] : [])))];
  const summaries = new Map((await media.library.summaries(ids)).map((summary) => [summary.id, summary]));
  return {
    ...verification,
    lines: verification.lines.map(({ mainMediaId, ...line }) => {
      const image = mainMediaId ? summaries.get(mainMediaId) : undefined;
      return { ...line, image: image ? { id: image.id, revision: image.revision, kind: image.kind, alt: image.alt } : null };
    }),
  };
}

export type VerifiedCartResponse = Awaited<ReturnType<typeof withImages>>;

// POST /api/cart/verify (docs/front-office/06 §2): current prices, stock and publication of each line.
export async function verifyCartRoute(request: Request): Promise<Response> {
  if (!verifyLimiter.allow(await clientKey())) return json({ error: "tooMany" }, 429);
  const parsed = cartVerifySchema.safeParse(await readJson(request));
  if (!parsed.success) return json({ error: "invalid" }, 422);
  try {
    return json(await withImages(await orders.verifyCart.execute(parsed.data.lines, parsed.data.fulfillment)));
  } catch (error) {
    logger.error({ err: error }, "cart verification failed");
    return json({ error: "unexpected" }, 500);
  }
}

// POST /api/orders (docs/front-office/06 §4): the order is saved before the WhatsApp message is returned.
export async function submitOrderRoute(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: "origin" }, 403);
  if (await mustServeMaintenance(await readSessionToken())) return json({ error: "maintenance" }, 503);
  if (!orderLimiter.allow(await clientKey())) return json({ error: "tooMany" }, 429);

  const parsed = submitOrderSchema.safeParse(await readJson(request));
  if (!parsed.success) return json({ error: "invalid" }, 422);
  const body = parsed.data;
  if (body.website !== "") return json({ error: "invalid" }, 422);
  if (Date.now() - body.startedAt < MINIMUM_FILL_MS) return json({ error: "tooFast" }, 422);

  try {
    const result = await orders.submit.execute({
      lines: body.lines,
      customer: body.customer,
      fulfillment: body.fulfillment,
      customerNote: body.customerNote,
      idempotencyKey: body.idempotencyKey,
      utmSource: pickUtm(body.utm),
    });
    if (!result.replayed) after(() => orders.notifySubmitted(result));
    return json(result, result.replayed ? 200 : 201);
  } catch (error) {
    if (error instanceof OrderingUnavailable) return json({ error: "unavailable" }, 503);
    if (error instanceof InvalidCustomerDetails) return json({ error: "customer", fields: error.fields }, 422);
    if (error instanceof CartNotValid) return json({ error: "cart", cart: await withImages(error.verification) }, 409);
    if (error instanceof InsufficientStock) return json({ error: "stock" }, 409);
    logger.error({ err: error }, "order submission failed");
    return json({ error: "unexpected" }, 500);
  }
}
