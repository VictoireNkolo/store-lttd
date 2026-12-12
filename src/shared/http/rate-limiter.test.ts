import { describe, expect, it } from "vitest";
import { RateLimiter } from "./rate-limiter";

describe("RateLimiter", () => {
  it("allows the limit per window and per key, then again once the window is over", () => {
    let now = 0;
    const limiter = new RateLimiter(2, 1_000, () => now);

    expect([limiter.allow("a"), limiter.allow("a"), limiter.allow("a"), limiter.allow("b")]).toEqual([true, true, false, true]);
    now = 1_000;
    expect(limiter.allow("a")).toBe(true);
  });
});
