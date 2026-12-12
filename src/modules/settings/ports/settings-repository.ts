// Raw storage of one record per group (or per technical key such as `integrations`).
export interface SettingsRepository {
  find(key: string): Promise<unknown | null>;
  save(key: string, value: unknown, updatedBy: string | null): Promise<void>;
}
