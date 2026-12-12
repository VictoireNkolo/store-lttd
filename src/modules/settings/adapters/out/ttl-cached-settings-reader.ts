import type { SettingsGroup, SettingsValues } from "../../application/settings-groups";
import type { SettingsReader } from "../../ports/settings-reader";

// Settings are read on every storefront request (header, footer, maintenance gate): a few seconds of
// cache keep the database quiet. `invalidate()` serves the process that saved; the short time to live
// covers the other processes (the middleware bundle, other instances).
export class TtlCachedSettingsReader implements SettingsReader {
  private readonly cache = new Map<SettingsGroup, { expiresAt: number; value: unknown }>();

  constructor(
    private readonly source: SettingsReader,
    private readonly ttlMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  async get<G extends SettingsGroup>(group: G): Promise<SettingsValues[G]> {
    const cached = this.cache.get(group);
    if (cached && cached.expiresAt > this.now()) return cached.value as SettingsValues[G];

    const value = await this.source.get(group);
    this.cache.set(group, { expiresAt: this.now() + this.ttlMs, value });
    return value;
  }

  invalidate(): void {
    this.cache.clear();
  }
}
