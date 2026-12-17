import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, settings } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { InvalidSetting, SuperAdminRequired } from "../../application/settings-errors";
import { DEFAULT_SETTINGS } from "../../application/settings-groups";
import { PrismaSettingsRepository } from "./prisma-settings-repository";

const SUPER_ADMIN = { userId: "user-sa", isSuperAdmin: true };
const SHOP_ADMIN = { userId: "user-ab", isSuperAdmin: false };

describe("settings adapters against PostgreSQL", () => {
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = randomBytes(32).toString("base64");
  });

  beforeEach(async () => {
    await prisma.auditLogEntry.deleteMany();
    await prisma.setting.deleteMany();
    settings.reader.invalidate();
  });

  afterAll(async () => {
    await prisma.auditLogEntry.deleteMany();
    await prisma.setting.deleteMany();
    await disconnect();
  });

  it("[BO-10.2] the quick switch takes the storefront offline and back online, read at once by the maintenance gate, and journaled", async () => {
    await settings.setStorefrontOnline(SUPER_ADMIN, false);
    expect((await settings.reader.get("maintenance")).active).toBe(true);

    await settings.setStorefrontOnline(SUPER_ADMIN, true);
    expect((await settings.reader.get("maintenance")).active).toBe(false);
    expect((await prisma.auditLogEntry.findMany({ where: { module: "settings" }, orderBy: { createdAt: "asc" } })).map((entry) => entry.action)).toEqual(["settings.storefrontOffline", "settings.storefrontOnline"]);
  });

  it("[BO-02.3] the quick switch refuses a shop administrator and stores nothing", async () => {
    await expect(settings.setStorefrontOnline(SHOP_ADMIN, false)).rejects.toBeInstanceOf(SuperAdminRequired);
    expect(await prisma.setting.count()).toBe(0);
    expect(await prisma.auditLogEntry.count()).toBe(0);
  });

  it("stores and updates one record per group", async () => {
    const repository = new PrismaSettingsRepository(prisma);

    await repository.save("commerce", { lowStockThreshold: 3 }, "user-1");
    await repository.save("commerce", { lowStockThreshold: 4 }, "user-2");

    expect(await repository.find("commerce")).toEqual({ lowStockThreshold: 4 });
    expect(await repository.find("whatsapp")).toBeNull();
    expect(await prisma.setting.count()).toBe(1);
    expect((await prisma.setting.findUniqueOrThrow({ where: { key: "commerce" } })).updatedBy).toBe("user-2");
  });

  it("[BO-10.1] a saved group is read back by the public port and defaults apply to the others", async () => {
    await settings.save(SUPER_ADMIN, "whatsapp", { ...DEFAULT_SETTINGS.whatsapp, number: "237655443322" });

    expect((await settings.reader.get("whatsapp")).number).toBe("237655443322");
    expect((await settings.reader.get("commerce")).lowStockThreshold).toBe(2);
  });

  it("[BO-10.4] writes the setting and its journal entry with the values before and after, in one transaction", async () => {
    await settings.save(SUPER_ADMIN, "commerce", { ...DEFAULT_SETTINGS.commerce, lowStockThreshold: 5 });

    const entries = await prisma.auditLogEntry.findMany();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      userId: "user-sa",
      action: "settings.updated",
      module: "settings",
      entityType: "Setting",
      entityId: "commerce",
      before: { lowStockThreshold: 2 },
      after: { lowStockThreshold: 5 },
    });
  });

  it("leaves neither the setting nor a journal entry when the values are refused", async () => {
    await expect(settings.save(SUPER_ADMIN, "whatsapp", { ...DEFAULT_SETTINGS.whatsapp, number: "12" })).rejects.toBeInstanceOf(InvalidSetting);

    expect(await prisma.setting.count()).toBe(0);
    expect(await prisma.auditLogEntry.count()).toBe(0);
  });

  it("[BO-02.1] refuses a Super administrator only group to another role, and stores nothing", async () => {
    await expect(settings.save(SHOP_ADMIN, "maintenance", { active: true, message: "Bientôt" })).rejects.toBeInstanceOf(SuperAdminRequired);

    expect(await prisma.setting.count()).toBe(0);
  });

  it("[BO-01.4] the session idle delay is stored by the Super administrator, read back by the public port and journaled", async () => {
    expect((await settings.reader.get("security")).sessionIdleMinutes).toBe(30);

    await settings.save(SUPER_ADMIN, "security", { sessionIdleMinutes: 90 });

    expect((await settings.reader.get("security")).sessionIdleMinutes).toBe(90);
    expect(await prisma.auditLogEntry.findFirstOrThrow()).toMatchObject({
      entityId: "security",
      before: { sessionIdleMinutes: 30 },
      after: { sessionIdleMinutes: 90 },
    });
  });

  it("[BO-01.4] refuses an idle delay out of bounds and a shop administrator, and stores nothing", async () => {
    await expect(settings.save(SUPER_ADMIN, "security", { sessionIdleMinutes: 241 })).rejects.toBeInstanceOf(InvalidSetting);
    await expect(settings.save(SHOP_ADMIN, "security", { sessionIdleMinutes: 60 })).rejects.toBeInstanceOf(SuperAdminRequired);

    expect(await prisma.setting.count()).toBe(0);
  });

  it("D11 stores the secret encrypted, never in clear in the setting nor in the journal", async () => {
    await settings.saveIntegration(SUPER_ADMIN, { provider: "meta", identifier: "app-123", secret: "very-secret-value" });

    const stored = JSON.stringify((await prisma.setting.findUniqueOrThrow({ where: { key: "integrations" } })).value);
    expect(stored).toContain("app-123");
    expect(stored).toContain("v1:");
    expect(stored).not.toContain("very-secret-value");
    expect(JSON.stringify(await prisma.auditLogEntry.findMany())).not.toContain("very-secret-value");
    expect(await settings.integrationCredentials.get("meta")).toEqual({ identifier: "app-123", secret: "very-secret-value" });
    expect(await settings.listIntegrations(SUPER_ADMIN)).toContainEqual({ provider: "meta", identifier: "app-123", secretConfigured: true });
  });

  it("the data migration deletes the stored X secrets and keeps the other integrations", async () => {
    const meta = { identifier: "app-123", encryptedSecret: "v1:meta" };
    await prisma.setting.create({
      data: { key: "integrations", value: { meta, x: { identifier: "key-x", encryptedSecret: "v1:x" } } },
    });
    const migration = readFileSync("prisma/schema/migrations/20261214090000_remove_x_integration/migration.sql", "utf8");

    await prisma.$executeRawUnsafe(migration);

    expect((await prisma.setting.findUniqueOrThrow({ where: { key: "integrations" } })).value).toEqual({ meta });
  });
});
