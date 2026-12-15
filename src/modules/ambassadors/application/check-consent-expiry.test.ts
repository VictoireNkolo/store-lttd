import { describe, expect, it } from "vitest";
import { fixedClock } from "@/shared/kernel/clock";
import type { ConsentExpiryReader } from "../ports/consent-expiry";
import { CheckConsentExpiry } from "./check-consent-expiry";

class InMemoryConsents implements ConsentExpiryReader {
  constructor(private readonly endDates: Date[]) {}
  async countEndedBetween(from: Date, to: Date) {
    return this.endDates.filter((date) => date >= from && date < to).length;
  }
  async countEndingBetween(from: Date, to: Date) {
    return this.endDates.filter((date) => date >= from && date < to).length;
  }
}

const NOW = new Date("2026-12-15T03:00:00Z");

describe("CheckConsentExpiry", () => {
  it("[BO-06.5] reports the consents that just ended and those ending within 30 days", async () => {
    const reader = new InMemoryConsents([
      new Date("2026-12-14T00:00:00Z"),
      new Date("2026-10-01T00:00:00Z"),
      new Date("2026-12-30T00:00:00Z"),
      new Date("2027-01-14T00:00:00Z"),
      new Date("2027-03-01T00:00:00Z"),
    ]);
    expect(await new CheckConsentExpiry({ reader, clock: fixedClock(NOW) }).execute()).toEqual({ ended: 1, endingSoon: 2 });
  });

  it("reports nothing when no consent is concerned", async () => {
    expect(await new CheckConsentExpiry({ reader: new InMemoryConsents([]), clock: fixedClock(NOW) }).execute()).toEqual({ ended: 0, endingSoon: 0 });
  });
});
