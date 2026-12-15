import { describe, expect, it } from "vitest";
import { DEFAULT_RETENTION, daysBefore, monthsBefore, readRetentionPolicy } from "./retention";

describe("retention policy", () => {
  it("[D12] defaults to 3 years for orders, 12 months for messages and the journal, 30 days for the trash", () => {
    expect(readRetentionPolicy({})).toEqual(DEFAULT_RETENTION);
    expect(DEFAULT_RETENTION).toMatchObject({ ordersMonths: 36, contactMessagesMonths: 12, auditMonths: 12, trashDays: 30 });
  });

  it("reads each duration from the environment and ignores invalid or dangerous values", () => {
    const policy = readRetentionPolicy({ RETENTION_ORDERS_MONTHS: "60", RETENTION_MESSAGES_MONTHS: "0", RETENTION_AUDIT_MONTHS: "abc", RETENTION_TRASH_DAYS: "-5", RETENTION_ORPHAN_MEDIA_DAYS: " " });
    expect(policy.ordersMonths).toBe(60);
    expect(policy.contactMessagesMonths).toBe(12);
    expect(policy.auditMonths).toBe(12);
    expect(policy.trashDays).toBe(30);
    expect(policy.orphanMediaDays).toBe(30);
  });
});

describe("retention dates", () => {
  it("goes back by calendar months and clamps the day to the target month", () => {
    expect(monthsBefore(new Date("2026-12-15T10:00:00Z"), 36).toISOString()).toBe("2023-12-15T10:00:00.000Z");
    expect(monthsBefore(new Date("2026-05-31T00:00:00Z"), 3).toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(monthsBefore(new Date("2026-03-15T00:00:00Z"), 12).toISOString()).toBe("2025-03-15T00:00:00.000Z");
  });

  it("goes back by days", () => {
    expect(daysBefore(new Date("2026-12-15T00:00:00Z"), 30).toISOString()).toBe("2026-11-15T00:00:00.000Z");
  });
});
