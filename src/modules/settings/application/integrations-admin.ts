import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { IntegrationCredentials, IntegrationCredentialsReader } from "../ports/integration-credentials";
import type { SecretCipher } from "../ports/secret-cipher";
import type { SettingsRepository } from "../ports/settings-repository";
import { INTEGRATION_PROVIDERS, INTEGRATIONS_KEY, type IntegrationProvider, type IntegrationView, type StoredIntegrations } from "./integrations";
import { IntegrationSecretRequired, InvalidSetting, SuperAdminRequired } from "./settings-errors";
import type { SettingsActor } from "./settings-admin";

type Dependencies = {
  settings: SettingsRepository;
  cipher: SecretCipher;
  auditLog: AuditLog;
};

export type SaveIntegrationInput = {
  provider: IntegrationProvider;
  identifier: string;
  // Absent or empty: keep the current secret.
  secret?: string;
};

const MAX_LENGTH = 500;

function assertSuperAdmin(actor: SettingsActor): void {
  if (!actor.isSuperAdmin) throw new SuperAdminRequired();
}

async function loadStored(settings: SettingsRepository): Promise<StoredIntegrations> {
  return ((await settings.find(INTEGRATIONS_KEY)) as StoredIntegrations | null) ?? {};
}

function toView(provider: IntegrationProvider, stored: StoredIntegrations): IntegrationView {
  const entry = stored[provider];
  return { provider, identifier: entry?.identifier ?? "", secretConfigured: Boolean(entry?.encryptedSecret) };
}

// Credentials of the social developer applications, entered in the admin by the Super administrator (decision D11).
export class IntegrationsAdmin {
  constructor(private readonly deps: Dependencies) {}

  async list(actor: SettingsActor): Promise<IntegrationView[]> {
    assertSuperAdmin(actor);
    const stored = await loadStored(this.deps.settings);
    return INTEGRATION_PROVIDERS.map((provider) => toView(provider, stored));
  }

  async save(actor: SettingsActor, input: SaveIntegrationInput): Promise<void> {
    assertSuperAdmin(actor);
    const identifier = input.identifier.trim();
    const secret = input.secret?.trim() ?? "";
    if (identifier.length > MAX_LENGTH || secret.length > MAX_LENGTH) throw new InvalidSetting(input.provider);

    const stored = await loadStored(this.deps.settings);
    const before = toView(input.provider, stored);
    const current = stored[input.provider];

    if (identifier === "" && secret === "") {
      delete stored[input.provider];
    } else {
      if (!current && secret === "") throw new IntegrationSecretRequired(input.provider);
      stored[input.provider] = {
        identifier,
        encryptedSecret: secret === "" ? (current?.encryptedSecret ?? "") : this.deps.cipher.encrypt(secret),
      };
    }

    await this.deps.settings.save(INTEGRATIONS_KEY, stored, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "integrations.updated",
      module: "settings",
      entityType: "Integration",
      entityId: input.provider,
      before: { identifier: before.identifier, secretConfigured: before.secretConfigured },
      after: { ...toViewFields(toView(input.provider, stored)), ...(secret === "" ? {} : { secretReplaced: true }) },
    });
  }
}

function toViewFields(view: IntegrationView): { identifier: string; secretConfigured: boolean } {
  return { identifier: view.identifier, secretConfigured: view.secretConfigured };
}

export class StoredIntegrationCredentials implements IntegrationCredentialsReader {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly cipher: SecretCipher,
  ) {}

  async get(provider: IntegrationProvider): Promise<IntegrationCredentials | null> {
    const entry = (await loadStored(this.settings))[provider];
    if (!entry?.encryptedSecret) return null;
    return { identifier: entry.identifier, secret: this.cipher.decrypt(entry.encryptedSecret) };
  }
}
