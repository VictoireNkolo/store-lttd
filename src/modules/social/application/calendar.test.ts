import { describe, expect, it } from "vitest";
import { calendarDays, entriesByDay, shiftAnchor } from "./calendar";
import type { SocialPost } from "./social";

function post(overrides: Partial<SocialPost>): SocialPost {
  return {
    id: "p1",
    title: "Hoodie",
    contentType: null,
    contentId: null,
    link: null,
    networks: ["facebook", "instagram"],
    texts: { default: "x" },
    sourceMediaId: null,
    scheduledAt: new Date("2026-12-20T09:00:00Z"),
    statusByNetwork: { facebook: { status: "scheduled" }, instagram: { status: "published" } },
    authorId: "u1",
    createdAt: new Date("2026-12-14T09:00:00Z"),
    ...overrides,
  };
}

describe("calendarDays", () => {
  it("[BO-08 §3] a month starts on Monday and covers whole weeks", () => {
    const days = calendarDays("month", "2026-12-14");
    expect(days[0]).toEqual({ date: "2026-11-30", inPeriod: false });
    expect(days).toHaveLength(35);
    expect(days.at(-1)).toEqual({ date: "2027-01-03", inPeriod: false });
    expect(days.filter((day) => day.inPeriod)).toHaveLength(31);
  });

  it("a week is the seven days from Monday", () => {
    const days = calendarDays("week", "2026-12-14");
    expect(days.map((day) => day.date)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  });
});

describe("shiftAnchor", () => {
  it("moves by a month or a week", () => {
    expect(shiftAnchor("month", "2026-12-14", 1)).toBe("2027-01-01");
    expect(shiftAnchor("month", "2026-01-31", -1)).toBe("2025-12-01");
    expect(shiftAnchor("week", "2026-12-14", -1)).toBe("2026-12-07");
  });
});

describe("entriesByDay", () => {
  it("[BO-08 §3] lists scheduled and published networks on their day, in the shop's time zone", () => {
    const late = post({ id: "p2", title: "Nuit", scheduledAt: new Date("2026-12-20T23:30:00Z"), networks: ["tiktok"], statusByNetwork: { tiktok: { status: "scheduled" } } });
    const entries = entriesByDay([post({}), late]);
    expect(entries.get("2026-12-20")?.map((entry) => `${entry.network}:${entry.status}`)).toEqual(["facebook:scheduled", "instagram:published"]);
    expect(entries.get("2026-12-21")?.map((entry) => entry.title)).toEqual(["Nuit"]);
  });

  it("filters by network and ignores drafts without a date", () => {
    const entries = entriesByDay([post({}), post({ id: "p3", scheduledAt: null })], "instagram");
    expect([...entries.values()].flat().map((entry) => entry.network)).toEqual(["instagram"]);
  });
});
