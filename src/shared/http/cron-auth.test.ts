import { describe, expect, it } from "vitest";
import { cronSecretProblem, isAuthorizedCron } from "./cron-auth";

const LONG_SECRET = "0123456789abcdef0123456789abcdef";
const withAuthorization = (value?: string) => new Request("http://localhost/api/cron/x", { method: "POST", headers: value ? { authorization: value } : {} });

describe("isAuthorizedCron", () => {
  it("accepts the bearer secret only", () => {
    expect(isAuthorizedCron(withAuthorization(`Bearer ${LONG_SECRET}`), LONG_SECRET)).toBe(true);
    expect(isAuthorizedCron(withAuthorization("Bearer wrong"), LONG_SECRET)).toBe(false);
    expect(isAuthorizedCron(withAuthorization(), LONG_SECRET)).toBe(false);
  });

  it("refuses everything when no secret is configured", () => {
    expect(isAuthorizedCron(withAuthorization("Bearer "), "")).toBe(false);
    expect(isAuthorizedCron(withAuthorization("Bearer anything"), undefined)).toBe(false);
  });
});

describe("cron secret strength", () => {
  it("[security] refuses a secret shorter than 32 characters, even when the caller sends it", () => {
    expect(isAuthorizedCron(withAuthorization("Bearer short"), "short")).toBe(false);
    expect(cronSecretProblem("short")).toBe("tooShort");
    expect(cronSecretProblem(undefined)).toBe("missing");
    expect(cronSecretProblem(LONG_SECRET)).toBeNull();
  });
});
