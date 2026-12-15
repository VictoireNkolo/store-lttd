import { describe, expect, it } from "vitest";
import { effectiveIndexing, isIndexingForcedOff } from "./indexing-policy";

describe("indexing policy", () => {
  it("follows the stored setting when the environment does not force noindex", () => {
    expect(effectiveIndexing(true, {})).toBe(true);
    expect(effectiveIndexing(false, {})).toBe(false);
    expect(effectiveIndexing(true, { FORCE_NOINDEX: "false" })).toBe(true);
  });

  it("[pre-production] FORCE_NOINDEX=true wins over a stored setting that allows indexing", () => {
    expect(isIndexingForcedOff({ FORCE_NOINDEX: "true" })).toBe(true);
    expect(isIndexingForcedOff({ FORCE_NOINDEX: " TRUE " })).toBe(true);
    expect(isIndexingForcedOff({ FORCE_NOINDEX: "1" })).toBe(true);
    expect(isIndexingForcedOff({ FORCE_NOINDEX: "yes" })).toBe(true);
    expect(isIndexingForcedOff({ FORCE_NOINDEX: "0" })).toBe(false);
    expect(effectiveIndexing(true, { FORCE_NOINDEX: "true" })).toBe(false);
  });
});
