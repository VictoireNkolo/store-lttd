import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemorySettingsRepository } from "../testing/in-memory-settings";
import { StoredSettingsReader } from "./stored-settings-reader";
import { MediaNotUsable } from "@/shared/kernel/media-references";
import { InvalidSetting, SuperAdminRequired } from "./settings-errors";
import { DEFAULT_SETTINGS } from "./settings-groups";
import { SettingsAdmin } from "./settings-admin";

const SUPER_ADMIN = { userId: "user-sa", isSuperAdmin: true };
const SHOP_ADMIN = { userId: "user-ab", isSuperAdmin: false };

function fixture(initial = {}) {
  const settings = new InMemorySettingsRepository();
  const auditLog = new InMemoryAuditLog();
  const media = { usabilityOf: async (ids: string[]) => ids.filter((id) => id !== "missing").map((id) => ({ id, hasAlt: id !== "no-alt", kind: id.endsWith(".pdf") ? ("pdf" as const) : id.endsWith(".svg") ? ("svg" as const) : ("image" as const) })) };
  const admin = new SettingsAdmin({ settings, auditLog, initial, media });
  const reader = new StoredSettingsReader(settings, initial);
  return { settings, auditLog, admin, reader };
}

describe("reading settings", () => {
  it("returns the starting values of docs/commun/07 when nothing is stored", async () => {
    const { reader } = fixture();

    expect(await reader.get("whatsapp")).toEqual(DEFAULT_SETTINGS.whatsapp);
    expect((await reader.get("commerce")).lowStockThreshold).toBe(2);
  });

  it("uses the initial values handed by the composition root (environment) until a group is saved", async () => {
    const { reader } = fixture({ commerce: { lowStockThreshold: 5 } });

    expect((await reader.get("commerce")).lowStockThreshold).toBe(5);
    expect((await reader.get("commerce")).referencePrefix).toBe("CMD");
  });
});

describe("[BO-10.1] saving settings", () => {
  it("a new WhatsApp number is read back by the other modules", async () => {
    const { admin, reader } = fixture();

    await admin.save(SUPER_ADMIN, "whatsapp", { ...DEFAULT_SETTINGS.whatsapp, number: "237655443322" });

    expect((await reader.get("whatsapp")).number).toBe("237655443322");
  });

  it("new contact details are read back by the other modules", async () => {
    const { admin, reader } = fixture();

    await admin.save(SHOP_ADMIN, "contactDetails", { ...DEFAULT_SETTINGS.contactDetails, email: "contact@ltdd.cm" });

    expect((await reader.get("contactDetails")).email).toBe("contact@ltdd.cm");
  });

  it("the low-stock threshold is a commerce setting", async () => {
    const { admin, reader } = fixture();

    await admin.save(SHOP_ADMIN, "commerce", { ...DEFAULT_SETTINGS.commerce, lowStockThreshold: 4 });

    expect((await reader.get("commerce")).lowStockThreshold).toBe(4);
  });
});


describe("[BO-10.4] audit trail of settings", () => {
  it("records the author and the values before and after", async () => {
    const { admin, auditLog } = fixture();

    await admin.save(SUPER_ADMIN, "whatsapp", { ...DEFAULT_SETTINGS.whatsapp, number: "237655443322" });

    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]).toMatchObject({
      userId: "user-sa",
      action: "settings.updated",
      module: "settings",
      entityType: "Setting",
      entityId: "whatsapp",
      before: { number: "237679175746" },
      after: { number: "237655443322" },
    });
  });

  it("records nothing and stores nothing when the values did not change", async () => {
    const { admin, auditLog, settings } = fixture();

    await admin.save(SUPER_ADMIN, "commerce", { ...DEFAULT_SETTINGS.commerce });

    expect(auditLog.entries).toHaveLength(0);
    expect(settings.records.size).toBe(0);
  });
});

describe("[BO-02.1] Super administrator only groups", () => {
  it.each(["whatsapp", "maintenance", "security", "retention"] as const)("a shop administrator cannot save the %s group", async (group) => {
    const { admin, settings } = fixture();

    await expect(admin.save(SHOP_ADMIN, group, DEFAULT_SETTINGS[group])).rejects.toBeInstanceOf(SuperAdminRequired);
    expect(settings.records.size).toBe(0);
  });

  it("a shop administrator can save the other groups", async () => {
    const { admin, reader } = fixture();

    await admin.save(SHOP_ADMIN, "appearance", { ...DEFAULT_SETTINGS.appearance, defaultTheme: "light" });

    expect((await reader.get("appearance")).defaultTheme).toBe("light");
  });
});

describe("validation of the business rules", () => {
  it.each([
    ["a number without the 237 country code", "679175746"],
    ["a number with spaces", "237 679 175 746"],
    ["a number that is too short", "23767917574"],
  ])("rejects %s for the WhatsApp destination", async (_label, number) => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, "whatsapp", { ...DEFAULT_SETTINGS.whatsapp, number })).rejects.toBeInstanceOf(InvalidSetting);
  });

  it("rejects a negative low-stock threshold", async () => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, "commerce", { ...DEFAULT_SETTINGS.commerce, lowStockThreshold: -1 })).rejects.toBeInstanceOf(InvalidSetting);
  });

  it("rejects an order reference prefix that is not 2 to 6 capital letters", async () => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, "commerce", { ...DEFAULT_SETTINGS.commerce, referencePrefix: "cmd-1" })).rejects.toBeInstanceOf(InvalidSetting);
  });

  it("rejects an accent color outside the brand charter", async () => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, "appearance", { ...DEFAULT_SETTINGS.appearance, accentColor: "#123456" })).rejects.toBeInstanceOf(InvalidSetting);
  });

  it("rejects a malformed notification address", async () => {
    const { admin } = fixture();

    await expect(
      admin.save(SUPER_ADMIN, "notifications", { ...DEFAULT_SETTINGS.notifications, orderEmails: ["not-an-email"] }),
    ).rejects.toBeInstanceOf(InvalidSetting);
  });

  it("rejects a maintenance mode without a message", async () => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, "maintenance", { active: true, message: " " })).rejects.toBeInstanceOf(InvalidSetting);
  });
});

describe("[BO-01.4] session idle delay", () => {
  it("defaults to 30 minutes", async () => {
    const { reader } = fixture();

    expect((await reader.get("security")).sessionIdleMinutes).toBe(30);
  });

  it("the Super administrator changes it and the other modules read it back, with the values before and after in the journal", async () => {
    const { admin, reader, auditLog } = fixture();

    await admin.save(SUPER_ADMIN, "security", { sessionIdleMinutes: 60 });

    expect((await reader.get("security")).sessionIdleMinutes).toBe(60);
    expect(auditLog.entries[0]).toMatchObject({
      userId: "user-sa",
      action: "settings.updated",
      entityId: "security",
      before: { sessionIdleMinutes: 30 },
      after: { sessionIdleMinutes: 60 },
    });
  });

  it.each([5, 240])("accepts the bound of %i minutes", async (sessionIdleMinutes) => {
    const { admin, reader } = fixture();

    await admin.save(SUPER_ADMIN, "security", { sessionIdleMinutes });

    expect((await reader.get("security")).sessionIdleMinutes).toBe(sessionIdleMinutes);
  });

  it.each([4, 241, 0, -30, 12.5, Number.NaN])("rejects %s minutes", async (sessionIdleMinutes) => {
    const { admin, settings } = fixture();

    await expect(admin.save(SUPER_ADMIN, "security", { sessionIdleMinutes })).rejects.toBeInstanceOf(InvalidSetting);
    expect(settings.records.size).toBe(0);
  });
});

describe("[D12] retention durations", () => {
  it("defaults to 12 months for the orders, the messages and the journal, 30 days for the trash, the detached media and the read notifications", async () => {
    const { reader } = fixture();

    expect(await reader.get("retention")).toEqual({ ordersMonths: 12, contactMessagesMonths: 12, auditMonths: 12, trashDays: 30, orphanMediaDays: 30, readNotificationsDays: 30 });
  });

  it("the Super administrator changes them, with the values before and after in the journal", async () => {
    const { admin, reader, auditLog } = fixture();

    await admin.save(SUPER_ADMIN, "retention", { ...DEFAULT_SETTINGS.retention, ordersMonths: 6, auditMonths: 6 });

    expect((await reader.get("retention")).ordersMonths).toBe(6);
    expect(auditLog.entries[0]).toMatchObject({ entityId: "retention", before: { ordersMonths: 12, auditMonths: 12 }, after: { ordersMonths: 6, auditMonths: 6 } });
  });

  it.each([
    ["ordersMonths", 0],
    ["contactMessagesMonths", -1],
    ["trashDays", 0],
    ["orphanMediaDays", 1.5],
    ["readNotificationsDays", 0],
    ["ordersMonths", Number.NaN],
  ] as const)("refuses %s = %s: a floor of 1, whole numbers only", async (field, value) => {
    const { admin, settings } = fixture();

    await expect(admin.save(SUPER_ADMIN, "retention", { ...DEFAULT_SETTINGS.retention, [field]: value })).rejects.toBeInstanceOf(InvalidSetting);
    expect(settings.records.size).toBe(0);
  });

  it.each([5, 13, 36])("[D12] refuses to keep the orders %s months: 6 to 12 months only", async (ordersMonths) => {
    const { admin, settings } = fixture();

    await expect(admin.save(SUPER_ADMIN, "retention", { ...DEFAULT_SETTINGS.retention, ordersMonths, auditMonths: 1 })).rejects.toBeInstanceOf(InvalidSetting);
    expect(settings.records.size).toBe(0);
  });

  it("refuses a journal that lives longer than the orders", async () => {
    const { admin } = fixture();

    await expect(admin.save(SUPER_ADMIN, "retention", { ...DEFAULT_SETTINGS.retention, ordersMonths: 12, auditMonths: 13 })).rejects.toBeInstanceOf(InvalidSetting);
    await expect(admin.save(SUPER_ADMIN, "retention", { ...DEFAULT_SETTINGS.retention, ordersMonths: 12, auditMonths: 12 })).resolves.not.toThrow();
  });
});

describe("[BO-07 §6] SEO settings", () => {
  const seo = DEFAULT_SETTINGS.seo;

  it("saves the defaults of the metadata and reads them back", async () => {
    const { admin, reader, auditLog } = fixture();

    await admin.save(SHOP_ADMIN, "seo", { ...seo, defaultTitle: "LTDD streetwear", defaultImageId: "media-1" });

    expect(await reader.get("seo")).toMatchObject({ defaultTitle: "LTDD streetwear", defaultImageId: "media-1" });
    expect(auditLog.entries[0]).toMatchObject({ action: "settings.updated", entityId: "seo", before: { defaultTitle: seo.defaultTitle }, after: { defaultTitle: "LTDD streetwear" } });
  });

  it("refuses a title above 60 characters, a template without the title mark and a description above 160", async () => {
    const { admin } = fixture();

    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, defaultTitle: "x".repeat(61) })).rejects.toBeInstanceOf(InvalidSetting);
    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, titleTemplate: "LTDD" })).rejects.toBeInstanceOf(InvalidSetting);
    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, defaultDescription: "x".repeat(161) })).rejects.toBeInstanceOf(InvalidSetting);
  });

  it("refuses a default share image that is missing or has no alternative text", async () => {
    const { admin } = fixture();

    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, defaultImageId: "missing" })).rejects.toBeInstanceOf(MediaNotUsable);
    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, defaultImageId: "no-alt" })).rejects.toBeInstanceOf(MediaNotUsable);
  });

  it("[BO-07 §5] refuses a PDF or an SVG as default share image", async () => {
    const { admin } = fixture();

    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, defaultImageId: "share.pdf" })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.save(SHOP_ADMIN, "seo", { ...seo, defaultImageId: "logo.svg" })).rejects.toMatchObject({ reason: "wrongKind" });
  });
});

describe("[BO-10.2] taking the storefront offline from the quick button (decision of 17 Dec 2026)", () => {
  it("the Super administrator takes the storefront offline and back online, keeping the message, with a journal entry each time", async () => {
    const { admin, reader, auditLog } = fixture();
    await admin.save(SUPER_ADMIN, "maintenance", { active: false, message: "Retour à 18 h." });

    await admin.setStorefrontOnline(SUPER_ADMIN, false);
    expect(await reader.get("maintenance")).toEqual({ active: true, message: "Retour à 18 h." });
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "settings.storefrontOffline", userId: "user-sa", entityId: "maintenance", before: { active: false }, after: { active: true } });

    await admin.setStorefrontOnline(SUPER_ADMIN, true);
    expect((await reader.get("maintenance")).active).toBe(false);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "settings.storefrontOnline", before: { active: true }, after: { active: false } });
  });

  it("[BO-02.3] refuses any other role, and changes nothing", async () => {
    const { admin, reader, auditLog } = fixture();

    await expect(admin.setStorefrontOnline(SHOP_ADMIN, false)).rejects.toBeInstanceOf(SuperAdminRequired);
    expect((await reader.get("maintenance")).active).toBe(false);
    expect(auditLog.entries).toHaveLength(0);
  });

  it("does nothing when the storefront is already in the requested state", async () => {
    const { admin, auditLog } = fixture();

    await admin.setStorefrontOnline(SUPER_ADMIN, true);
    expect(auditLog.entries).toHaveLength(0);
  });
});
