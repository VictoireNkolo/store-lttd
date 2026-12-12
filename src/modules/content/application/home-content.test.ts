import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOME_SETTINGS,
  enabledAnimationNames,
  isLive,
  liveItems,
  mergeHomeSettings,
  numberSections,
  romanNumeral,
  type PublicationState,
} from "./home-content";

const at = (iso: string) => new Date(iso);
const item = (overrides: { startsAt?: Date | null; endsAt?: Date | null; status?: PublicationState; position?: number } = {}) => ({
  startsAt: null,
  endsAt: null,
  status: "published" as PublicationState,
  position: 1,
  ...overrides,
});

describe("home content rules", () => {
  it("[BO-06.3] shows an announcement only during its period", () => {
    const december = item({ startsAt: at("2026-12-01T00:00:00Z"), endsAt: at("2026-12-31T00:00:00Z") });

    expect(isLive(december, at("2026-11-30T12:00:00Z"))).toBe(false);
    expect(isLive(december, at("2026-12-15T12:00:00Z"))).toBe(true);
    expect(isLive(december, at("2027-01-01T00:00:00Z"))).toBe(false);
  });

  it("never shows an unpublished item, and orders the others", () => {
    const items = [item({ position: 2 }), item({ position: 1 }), item({ status: "hidden", position: 0 })];

    expect(liveItems(items, at("2026-12-15T00:00:00Z")).map((live) => live.position)).toEqual([1, 2]);
  });

  it("[FO-02.1] numbers the sections shown, keeping the sequence continuous", () => {
    const numerals = numberSections(["hero", "trust", "audiences", "selection", "brands", "series"]);

    expect([...numerals.entries()]).toEqual([
      ["hero", "I"],
      ["audiences", "II"],
      ["selection", "III"],
      ["series", "IV"],
    ]);
  });

  it("writes Roman numerals from I to X", () => {
    expect([1, 4, 5, 9, 10].map(romanNumeral)).toEqual(["I", "IV", "V", "IX", "X"]);
  });

  it("[BO-06.2] fills missing home settings with the documented defaults", () => {
    expect(mergeHomeSettings("slider", null)).toEqual(DEFAULT_HOME_SETTINGS.slider);
    expect(mergeHomeSettings("slider", { durationSeconds: 8 })).toMatchObject({ durationSeconds: 8, transitionSeconds: 2.2 });
  });

  it("[BO-06.2] lists the effects that are on, and none when the global switch is off", () => {
    const settings = { ...DEFAULT_HOME_SETTINGS.animations, wave: false };

    expect(enabledAnimationNames(settings, true)).not.toContain("wave");
    expect(enabledAnimationNames(settings, true)).toContain("coin");
    expect(enabledAnimationNames(settings, false)).toEqual([]);
  });
});
