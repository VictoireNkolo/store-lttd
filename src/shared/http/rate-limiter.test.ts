import { describe, expect, it } from "vitest";
import { ConcurrencyLimiter, positiveIntegerSetting, RateLimiter } from "./rate-limiter";

describe("RateLimiter", () => {
  it("allows the limit per window and per key, then again once the window is over", () => {
    let now = 0;
    const limiter = new RateLimiter(2, 1_000, () => now);

    expect([limiter.allow("a"), limiter.allow("a"), limiter.allow("a"), limiter.allow("b")]).toEqual([true, true, false, true]);
    now = 1_000;
    expect(limiter.allow("a")).toBe(true);
  });
});

describe("ConcurrencyLimiter", () => {
  it("[BO-07.6] lets a key run a bounded number of tasks at once, and frees a slot when one ends, even on failure", async () => {
    const limiter = new ConcurrencyLimiter(2);
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => (finish = resolve));

    const first = limiter.run("a", () => pending);
    const second = limiter.run("a", () => pending);
    expect(await limiter.run("a", async () => "third")).toEqual({ ran: false });
    expect(await limiter.run("b", async () => "other key")).toEqual({ ran: true, value: "other key" });
    finish();
    await Promise.all([first, second]);
    await expect(limiter.run("a", async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(await limiter.run("a", async () => "again")).toEqual({ ran: true, value: "again" });
  });
});

describe("positiveIntegerSetting", () => {
  it("reads a whole number of at least 1, and falls back on anything else", () => {
    expect(positiveIntegerSetting("30", 120)).toBe(30);
    for (const raw of [undefined, "", "0", "-4", "2.5", "abc", "1e3"]) expect(positiveIntegerSetting(raw, 120), String(raw)).toBe(120);
  });
});
