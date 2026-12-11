import { describe, expect, it } from "vitest";
import { redactSensitive } from "./audit-entry";

describe("redactSensitive", () => {
  it("drops secrets, password hashes and tokens, including nested ones", () => {
    const redacted = redactSensitive({
      name: "Awa",
      passwordHash: "$argon2id$...",
      account: { token: "abc", email: "awa@ltdd.cm" },
    });

    expect(redacted).toEqual({ name: "Awa", account: { email: "awa@ltdd.cm" } });
  });

  it("keeps undefined as undefined", () => {
    expect(redactSensitive(undefined)).toBeUndefined();
  });
});
