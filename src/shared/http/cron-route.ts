import "server-only";
import { isAuthorizedCron } from "./cron-auth";
import { logger } from "@/shared/logging/logger";

// What a task reports: counters only, never personal data (they go to the technical log and to the response).
export type TaskReport = Record<string, number>;

// One scheduled task = one POST route (docs/commun/01 §7): secret check (401), the task, then one structured log
// line with the counters and the duration. An error is logged and answered as 500 without detail.
export function cronRoute(task: string, run: () => Promise<TaskReport>, afterRun?: (report: TaskReport) => void): (request: Request) => Promise<Response> {
  return async (request) => {
    if (!isAuthorizedCron(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
    const startedAt = Date.now();
    try {
      const report = await run();
      afterRun?.(report);
      logger.info({ task, ...report, durationMs: Date.now() - startedAt }, "scheduled task done");
      return Response.json(report);
    } catch (error) {
      logger.error({ task, err: error, durationMs: Date.now() - startedAt }, "scheduled task failed");
      return Response.json({ error: "unexpected" }, { status: 500 });
    }
  };
}
