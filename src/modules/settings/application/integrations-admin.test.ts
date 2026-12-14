import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { FakeSecretCipher, InMemorySettingsRepository } from "../testing/in-memory-settings";
import { IntegrationSecretRequired, SuperAdminRequired } from "./settings-errors";
import { IntegrationsAdmin, StoredIntegrationCredentials } from "./integrations-admin";

const SUPER_ADMIN = { userId: "user-sa", isSuperAdmin: true };
const SHOP_ADMIN = { userId: "user-ab", isSuperAdmin: false };

function fixture() {
  const settings = new InMemorySettingsRepository();
  const cipher = new FakeSecretCipher();
  const auditLog = new InMemoryAuditLog();
  return {
    settings,
    auditLog,
    admin: new IntegrationsAdmin({ settings, cipher, auditLog }),
    credentials: new StoredIntegrationCredentials(settings, cipher),
  };
}

describe("D11 integrations typed in the admin", () => {
  it("encrypts the secret before it is stored", async () => {
    const { admin, settings } = fixture();

    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" });

    const stored = JSON.stringify(settings.records.get("integrations"));
    expect(stored).toContain("app-123");
    expect(stored).not.toContain("very-secret");
  });

  it("hands the decrypted credentials to the social module only through its port", async () => {
    const { admin, credentials } = fixture();
    await admin.save(SUPER_ADMIN, { provider: "tiktok", identifier: "client-key", secret: "client-secret" });

    expect(await credentials.get("tiktok")).toEqual({ identifier: "client-key", secret: "client-secret" });
    expect(await credentials.get("meta")).toBeNull();
  });

  it("never re-displays a secret: the list only says it is configured", async () => {
    const { admin } = fixture();
    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" });

    const views = await admin.list(SUPER_ADMIN);

    expect(views).toContainEqual({ provider: "meta", identifier: "app-123", secretConfigured: true });
    expect(views).toContainEqual({ provider: "tiktok", identifier: "", secretConfigured: false });
    expect(JSON.stringify(views)).not.toContain("very-secret");
  });

  it("keeps the current secret when only the identifier is changed", async () => {
    const { admin, credentials } = fixture();
    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" });

    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-456" });

    expect(await credentials.get("meta")).toEqual({ identifier: "app-456", secret: "very-secret" });
  });

  it("replaces the secret when a new one is typed", async () => {
    const { admin, credentials } = fixture();
    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" });

    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "rotated-secret" });

    expect((await credentials.get("meta"))?.secret).toBe("rotated-secret");
  });

  it("requires a secret the first time an identifier is entered", async () => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, { provider: "tiktok", identifier: "key-1" })).rejects.toBeInstanceOf(IntegrationSecretRequired);
  });

  it("removes the configuration of a provider when both fields are emptied", async () => {
    const { admin, credentials } = fixture();
    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" });

    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "" });

    expect(await credentials.get("meta")).toBeNull();
  });

  it("is reserved to the Super administrator", async () => {
    const { admin, settings } = fixture();

    await expect(admin.save(SHOP_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" })).rejects.toBeInstanceOf(SuperAdminRequired);
    await expect(admin.list(SHOP_ADMIN)).rejects.toBeInstanceOf(SuperAdminRequired);
    expect(settings.records.size).toBe(0);
  });
});

describe("[BO-10.4] audit trail of integrations", () => {
  it("records who changed what without ever writing a secret, clear or encrypted", async () => {
    const { admin, auditLog } = fixture();

    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret" });
    await admin.save(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "rotated-secret" });

    expect(auditLog.entries).toHaveLength(2);
    expect(auditLog.entries[0]).toMatchObject({
      userId: "user-sa",
      action: "integrations.updated",
      module: "settings",
      entityType: "Integration",
      entityId: "meta",
      before: { identifier: "", secretConfigured: false },
      after: { identifier: "app-123", secretConfigured: true, secretReplaced: true },
    });
    const written = JSON.stringify(auditLog.entries);
    expect(written).not.toContain("very-secret");
    expect(written).not.toContain("rotated-secret");
    expect(written).not.toContain("enc:");
  });
});
