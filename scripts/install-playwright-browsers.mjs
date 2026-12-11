import { spawnSync } from "node:child_process";

// Browsers are installed inside node_modules (PLAYWRIGHT_BROWSERS_PATH=0) to keep everything in the project folder.
const result = spawnSync("playwright", ["install", "chromium"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: "0" },
});

process.exit(result.status ?? 1);
