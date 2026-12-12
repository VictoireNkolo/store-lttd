import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, type SettingsGroup, type SettingsValues } from "../../application/settings-groups";
import type { SettingsReader } from "../../ports/settings-reader";
import { TtlCachedSettingsReader } from "./ttl-cached-settings-reader";

class CountingReader implements SettingsReader {
  reads = 0;
  threshold = 2;

  async get<G extends SettingsGroup>(group: G): Promise<SettingsValues[G]> {
    this.reads += 1;
    return { ...DEFAULT_SETTINGS[group], lowStockThreshold: this.threshold } as SettingsValues[G];
  }
}

describe("TtlCachedSettingsReader", () => {
  it("reads the source once during the time to live", async () => {
    const source = new CountingReader();
    const reader = new TtlCachedSettingsReader(source, 5_000, () => 1_000);

    await reader.get("commerce");
    await reader.get("commerce");

    expect(source.reads).toBe(1);
  });

  it("reads the source again once the time to live has passed", async () => {
    const source = new CountingReader();
    let now = 0;
    const reader = new TtlCachedSettingsReader(source, 5_000, () => now);

    await reader.get("commerce");
    now = 5_001;
    source.threshold = 9;

    expect((await reader.get("commerce")).lowStockThreshold).toBe(9);
  });

  it("serves a new value immediately after an invalidation", async () => {
    const source = new CountingReader();
    const reader = new TtlCachedSettingsReader(source, 5_000, () => 0);
    await reader.get("commerce");
    source.threshold = 7;

    reader.invalidate();

    expect((await reader.get("commerce")).lowStockThreshold).toBe(7);
  });
});
