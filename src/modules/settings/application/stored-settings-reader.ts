import type { SettingsReader } from "../ports/settings-reader";
import type { SettingsRepository } from "../ports/settings-repository";
import { mergeSettings, type InitialSettings, type SettingsGroup, type SettingsValues } from "./settings-groups";

// Stored values over the initial values over the documented defaults.
export class StoredSettingsReader implements SettingsReader {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly initial: InitialSettings,
  ) {}

  async get<G extends SettingsGroup>(group: G): Promise<SettingsValues[G]> {
    return mergeSettings(group, this.initial, await this.settings.find(group));
  }
}
