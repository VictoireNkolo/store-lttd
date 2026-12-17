// Runs one scheduled task by calling its route: `pnpm cron:run <task>` (or `node scripts/run-cron.mjs <task>`).
// Uses APP_URL and CRON_SECRET from the environment (or from .env). The same call works from any scheduler:
//   curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/<task>"
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const TASKS = ["campaigns", "orders-expiry", "orders-retention", "partners", "trash", "sessions", "messages-retention", "notifications-retention", "audit-retention"];
const task = process.argv[2];

if (!task || !TASKS.includes(task)) {
  console.error(`Usage: pnpm cron:run <task>\nTasks: ${TASKS.join(", ")}`);
  process.exit(2);
}

const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET is not set.");
  process.exit(2);
}

const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const response = await fetch(`${base}/api/cron/${task}`, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
const body = await response.text();
console.log(`${task}: HTTP ${response.status} ${body}`);
process.exit(response.ok ? 0 : 1);
