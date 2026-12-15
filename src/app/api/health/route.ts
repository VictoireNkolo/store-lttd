import { health } from "@/composition-root";
import { RateLimiter } from "@/shared/http/rate-limiter";
import { readRequestContext } from "@/shared/http/request-context";

export const dynamic = "force-dynamic";

const MINUTE_MS = 60_000;
// Light on purpose: a monitor asks every minute or so; a flood from one address is refused before it reaches the database.
const limiter = new RateLimiter(60, MINUTE_MS);

// GET /api/health: for the uptime monitor and the load balancer. Public on purpose and free of any data: only the
// state of each dependency. 503 when one is down, so that a monitor can alert on the status code alone.
export async function GET(): Promise<Response> {
  const { ip } = await readRequestContext();
  if (!limiter.allow(ip ?? "unknown")) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });
  const report = await health.check();
  return Response.json(report, { status: report.status === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
