import "server-only";
import { z } from "zod";
import { social } from "@/composition-root";
import { positiveIntegerSetting, RateLimiter } from "@/shared/http/rate-limiter";
import { readRequestContext } from "@/shared/http/request-context";
import { isSameOrigin } from "@/shared/http/same-origin";
import { logger } from "@/shared/logging/logger";

const MINUTE_MS = 60_000;
// Events carry no personal data, but anyone can post them: limited per IP (configurable for the E2E suite).
const eventLimiter = new RateLimiter(positiveIntegerSetting(process.env.SOCIAL_EVENT_RATE_LIMIT, 60), MINUTE_MS);

const shareSchema = z.object({ type: z.string().max(30), id: z.string().min(1).max(64), channel: z.string().max(20) });
const visitSchema = z.object({ source: z.string().max(60), medium: z.string().max(60).default(""), campaign: z.string().max(60).default("") });

const NO_STORE = { "Cache-Control": "no-store" };

async function accept(request: Request): Promise<{ body: unknown } | Response> {
  if (!isSameOrigin(request)) return Response.json({ error: "origin" }, { status: 403, headers: NO_STORE });
  if (!eventLimiter.allow((await readRequestContext()).ip ?? "unknown")) return Response.json({ error: "tooMany" }, { status: 429, headers: NO_STORE });
  try {
    return { body: await request.json() };
  } catch {
    return Response.json({ error: "invalid" }, { status: 422, headers: NO_STORE });
  }
}

// POST /api/partages {type, id, channel} (docs/front-office/08 §3): one click on a share channel.
export async function recordShareRoute(request: Request): Promise<Response> {
  const received = await accept(request);
  if (received instanceof Response) return received;
  const parsed = shareSchema.safeParse(received.body);
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 422, headers: NO_STORE });
  try {
    await social.stats.recordShare({ channel: parsed.data.channel, contentType: parsed.data.type, contentId: parsed.data.id });
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    logger.error({ err: error }, "share event failed");
    return Response.json({ error: "unexpected" }, { status: 500, headers: NO_STORE });
  }
}

// POST /api/visites {source, medium, campaign}: a landing that carried a utm_source (statistics by network).
export async function recordVisitRoute(request: Request): Promise<Response> {
  const received = await accept(request);
  if (received instanceof Response) return received;
  const parsed = visitSchema.safeParse(received.body);
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 422, headers: NO_STORE });
  try {
    await social.stats.recordVisit(parsed.data);
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    logger.error({ err: error }, "visit event failed");
    return Response.json({ error: "unexpected" }, { status: 500, headers: NO_STORE });
  }
}
