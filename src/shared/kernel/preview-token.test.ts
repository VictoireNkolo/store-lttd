import { describe, expect, it } from "vitest";
import { PREVIEW_TTL_MS, signPreviewToken, verifyPreviewToken } from "./preview-token";

const secret = "a-long-application-secret-for-the-tests";
const now = new Date("2026-12-15T10:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

describe("preview token [BO-03.5]", () => {
  it("gives back the subject it was signed for", () => {
    const token = signPreviewToken({ kind: "product", id: "p-1" }, secret, now);

    expect(verifyPreviewToken(token, secret, later(60_000))).toEqual({ kind: "product", id: "p-1" });
  });

  it("is valid for 15 minutes and not a second longer", () => {
    const token = signPreviewToken({ kind: "product", id: "p-1" }, secret, now);

    expect(verifyPreviewToken(token, secret, later(PREVIEW_TTL_MS - 1))).not.toBeNull();
    expect(verifyPreviewToken(token, secret, later(PREVIEW_TTL_MS))).toBeNull();
  });

  it("refuses a token signed with another secret", () => {
    const token = signPreviewToken({ kind: "product", id: "p-1" }, "another-secret", now);

    expect(verifyPreviewToken(token, secret, now)).toBeNull();
  });

  it("refuses a token whose subject was altered", () => {
    const [, signature] = signPreviewToken({ kind: "product", id: "p-1" }, secret, now).split(".");
    const forged = Buffer.from(JSON.stringify({ k: "product", i: "p-2", e: now.getTime() + PREVIEW_TTL_MS })).toString("base64url");

    expect(verifyPreviewToken(`${forged}.${signature}`, secret, now)).toBeNull();
  });

  it("refuses malformed tokens", () => {
    for (const token of ["", "abc", "a.b.c", ".", "payload."]) expect(verifyPreviewToken(token, secret, now)).toBeNull();
  });
});
