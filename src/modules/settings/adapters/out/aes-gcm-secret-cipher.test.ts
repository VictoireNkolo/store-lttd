import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AesGcmSecretCipher, LazySecretCipher } from "./aes-gcm-secret-cipher";

const key = () => randomBytes(32).toString("base64");

describe("AesGcmSecretCipher", () => {
  it("decrypts what it encrypted", () => {
    const cipher = new AesGcmSecretCipher(key());

    expect(cipher.decrypt(cipher.encrypt("EAAG-secret-123"))).toBe("EAAG-secret-123");
  });

  it("never writes the secret in clear and uses a new nonce each time", () => {
    const cipher = new AesGcmSecretCipher(key());

    const first = cipher.encrypt("EAAG-secret-123");
    const second = cipher.encrypt("EAAG-secret-123");

    expect(first).not.toContain("EAAG-secret-123");
    expect(first).not.toBe(second);
    expect(first.startsWith("v1:")).toBe(true);
  });

  it("refuses a payload altered in the database", () => {
    const cipher = new AesGcmSecretCipher(key());
    const payload = cipher.encrypt("secret");
    const raw = Buffer.from(payload.slice(3), "base64");
    raw.writeUInt8(raw.readUInt8(raw.length - 1) ^ 1, raw.length - 1);

    expect(() => cipher.decrypt(`v1:${raw.toString("base64")}`)).toThrow();
  });

  it("refuses a payload encrypted with another key", () => {
    const payload = new AesGcmSecretCipher(key()).encrypt("secret");

    expect(() => new AesGcmSecretCipher(key()).decrypt(payload)).toThrow();
  });

  it("requires a key of 32 bytes encoded in base64", () => {
    expect(() => new AesGcmSecretCipher("too-short")).toThrow(/ENCRYPTION_KEY/);
    expect(() => new AesGcmSecretCipher("")).toThrow(/ENCRYPTION_KEY/);
  });
});

describe("LazySecretCipher", () => {
  it("only complains about a missing key when a secret is actually handled", () => {
    const cipher = new LazySecretCipher(() => undefined);

    expect(() => cipher.encrypt("secret")).toThrow(/ENCRYPTION_KEY/);
  });
});
