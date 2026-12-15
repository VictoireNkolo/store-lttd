import { checkHealth } from "@/shared/kernel/health";
import { prisma } from "@/shared/persistence/prisma-client";

export const dynamic = "force-dynamic";

// GET /api/health: for the uptime monitor and the load balancer. Public on purpose and free of any data: only the
// state of each dependency. 503 when one is down, so that a monitor can alert on the status code alone.
export async function GET(): Promise<Response> {
  const report = await checkHealth({ database: () => prisma.$queryRaw`SELECT 1` });
  return Response.json(report, { status: report.status === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
