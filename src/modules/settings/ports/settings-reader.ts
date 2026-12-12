import type { SettingsGroup, SettingsValues } from "../application/settings-groups";

// Public port of the settings module: every other module reads its settings through it
// (low-stock threshold, WhatsApp number, order reference prefix, maintenance…).
export interface SettingsReader {
  get<G extends SettingsGroup>(group: G): Promise<SettingsValues[G]>;
}
