import { describe, expect, it } from "vitest";
import { fixedClock } from "@/shared/kernel/clock";
import type { PartnerExpiryReader } from "../ports/partner-expiry";
import { CheckPartnerExpiry } from "./check-partner-expiry";

class InMemoryPartners implements PartnerExpiryReader {
  constructor(private readonly endDates: Date[]) {}
  async countEndedBetween(from: Date, to: Date) {
    return this.endDates.filter((date) => date >= from && date < to).length;
  }
}

describe("CheckPartnerExpiry", () => {
  it("[BO-06.4] reports the partners whose end date has just passed, and not the older or the future ones", async () => {
    const reader = new InMemoryPartners([new Date("2026-12-14T12:00:00Z"), new Date("2026-11-01T00:00:00Z"), new Date("2027-01-01T00:00:00Z")]);
    const task = new CheckPartnerExpiry({ reader, clock: fixedClock(new Date("2026-12-15T03:00:00Z")) });
    expect(await task.execute()).toEqual({ ended: 1 });
  });
});
