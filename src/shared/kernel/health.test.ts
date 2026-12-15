import { describe, expect, it } from "vitest";
import { checkHealth } from "./health";

describe("checkHealth", () => {
  it("is ok when every probe answers", async () => {
    expect(await checkHealth({ database: async () => 1 })).toEqual({ status: "ok", checks: { database: "up" } });
  });

  it("is degraded when a probe fails, without leaking the error", async () => {
    const report = await checkHealth({ database: async () => Promise.reject(new Error("password authentication failed for user ltdd")) });
    expect(report).toEqual({ status: "degraded", checks: { database: "down" } });
    expect(JSON.stringify(report)).not.toContain("password");
  });

  it("is degraded when a probe does not answer in time", async () => {
    const report = await checkHealth({ database: () => new Promise(() => undefined) }, 20);
    expect(report.checks.database).toBe("down");
  });
});
