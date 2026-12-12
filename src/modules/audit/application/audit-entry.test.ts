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

  it("drops the credentials of the social network applications (D11)", () => {
    const redacted = redactSensitive({
      appId: "123",
      appSecret: "s1",
      clientSecret: "s2",
      apiSecret: "s3",
      apiKey: "k",
      encryptedSecret: "enc",
    });

    expect(redacted).toEqual({ appId: "123" });
  });

  it("keeps undefined as undefined", () => {
    expect(redactSensitive(undefined)).toBeUndefined();
  });
});
