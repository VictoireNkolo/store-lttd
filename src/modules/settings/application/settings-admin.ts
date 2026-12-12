import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { SettingsRepository } from "../ports/settings-repository";
import { SuperAdminRequired } from "./settings-errors";
import { isSuperAdminOnly, mergeSettings, type InitialSettings, type SettingsGroup, type SettingsValues } from "./settings-groups";
import { validateSettings } from "./settings-validation";

export const SETTINGS_AUDIT_MODULE = "settings";

// Permission to manage the module is checked by the caller; the Super administrator rule lives here.
export type SettingsActor = { userId: string; isSuperAdmin: boolean };

type Dependencies = {
  settings: SettingsRepository;
  auditLog: AuditLog;
  initial: InitialSettings;
};

export class SettingsAdmin {
  constructor(private readonly deps: Dependencies) {}

  async save<G extends SettingsGroup>(actor: SettingsActor, group: G, values: SettingsValues[G]): Promise<void> {
    if (isSuperAdminOnly(group) && !actor.isSuperAdmin) throw new SuperAdminRequired();
    validateSettings(group, values);

    const before = mergeSettings(group, this.deps.initial, await this.deps.settings.find(group));
    if (sameValues(before, values)) return;

    await this.deps.settings.save(group, values, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "settings.updated",
      module: SETTINGS_AUDIT_MODULE,
      entityType: "Setting",
      entityId: group,
      before,
      after: values,
    });
  }
}

function sameValues(left: object, right: object): boolean {
  return stable(left) === stable(right);
}

function stable(value: unknown): string {
  return JSON.stringify(value, (_key, nested: unknown) =>
    nested && typeof nested === "object" && !Array.isArray(nested)
      ? Object.fromEntries(Object.entries(nested).sort(([a], [b]) => a.localeCompare(b)))
      : nested,
  );
}
