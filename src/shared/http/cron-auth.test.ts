import { describe, expect, it } from "vitest";
import { isAuthorizedCron } from "./cron-auth";

const withAuthorization = (value?: string) => new Request("http://localhost/api/cron/x", { method: "POST", headers: value ? { authorization: value } : {} });

describe("isAuthorizedCron", () => {
  it("accepts the bearer secret only", () => {
    expect(isAuthorizedCron(withAuthorization("Bearer s3cret-value"), "s3cret-value")).toBe(true);
    expect(isAuthorizedCron(withAuthorization("Bearer wrong"), "s3cret-value")).toBe(false);
    expect(isAuthorizedCron(withAuthorization(), "s3cret-value")).toBe(false);
  });

  it("refuses everything when no secret is configured", () => {
    expect(isAuthorizedCron(withAuthorization("Bearer "), "")).toBe(false);
    expect(isAuthorizedCron(withAuthorization("Bearer anything"), undefined)).toBe(false);
  });
});
