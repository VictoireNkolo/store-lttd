import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { assertUsableMedia, type MediaUsability } from "@/shared/kernel/media-references";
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
  media: MediaUsability;
};

export class SettingsAdmin {
  constructor(private readonly deps: Dependencies) {}

  async save<G extends SettingsGroup>(actor: SettingsActor, group: G, values: SettingsValues[G]): Promise<void> {
    if (isSuperAdminOnly(group) && !actor.isSuperAdmin) throw new SuperAdminRequired();
    validateSettings(group, values);
    // The default share image is a photo with its alternative text (BO-07 §5, §6).
    if (group === "seo") await assertUsableMedia(this.deps.media, [(values as SettingsValues["seo"]).defaultImageId], { kinds: ["image"] });
    await this.persist(actor, group, values, "settings.updated");
  }

  // Quick button of the administration (decision of 17 Dec 2026): the maintenance mode, with its saved message.
  async setStorefrontOnline(actor: SettingsActor, online: boolean): Promise<void> {
    if (!actor.isSuperAdmin) throw new SuperAdminRequired();
    const current = mergeSettings("maintenance", this.deps.initial, await this.deps.settings.find("maintenance"));
    const values = { ...current, active: !online };
    validateSettings("maintenance", values);
    await this.persist(actor, "maintenance", values, online ? "settings.storefrontOnline" : "settings.storefrontOffline");
  }

  private async persist<G extends SettingsGroup>(actor: SettingsActor, group: G, values: SettingsValues[G], action: string): Promise<void> {
    const before = mergeSettings(group, this.deps.initial, await this.deps.settings.find(group));
    if (sameValues(before, values)) return;

    await this.deps.settings.save(group, values, actor.userId);
    await this.deps.auditLog.record({ userId: actor.userId, action, module: SETTINGS_AUDIT_MODULE, entityType: "Setting", entityId: group, before, after: values });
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
