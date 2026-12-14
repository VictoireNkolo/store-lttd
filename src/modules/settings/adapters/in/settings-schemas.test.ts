import { describe, expect, it } from "vitest";
import { integrationSchema, SETTINGS_SCHEMAS, settingsGroupSchema } from "./settings-schemas";

function form(values: Record<string, string>): Record<string, string> {
  return values;
}

describe("settings forms coerce the raw input", () => {
  it("turns the commerce numbers into numbers and the prefix into capitals", () => {
    const parsed = SETTINGS_SCHEMAS.commerce.parse(form({ currency: " FCFA ", referencePrefix: "cmd", requestExpirationDays: "7", lowStockThreshold: "3" }));

    expect(parsed).toEqual({ currency: "FCFA", referencePrefix: "CMD", requestExpirationDays: 7, lowStockThreshold: 3 });
  });

  it("refuses an empty or non numeric number", () => {
    const base = { currency: "FCFA", referencePrefix: "CMD" };

    expect(SETTINGS_SCHEMAS.commerce.safeParse(form({ ...base, requestExpirationDays: "", lowStockThreshold: "2" })).success).toBe(false);
    expect(SETTINGS_SCHEMAS.commerce.safeParse(form({ ...base, requestExpirationDays: "7", lowStockThreshold: "abc" })).success).toBe(false);
  });

  it("reads a checkbox as present or absent", () => {
    expect(SETTINGS_SCHEMAS.maintenance.parse(form({ active: "on", message: "Bientôt" })).active).toBe(true);
    expect(SETTINGS_SCHEMAS.maintenance.parse(form({ message: "Bientôt" })).active).toBe(false);
  });

  it("splits the notification addresses typed one per line, lowercased and without duplicates", () => {
    const parsed = SETTINGS_SCHEMAS.notifications.parse(
      form({ orderEmails: "Awa@ltdd.cm\r\nawa@ltdd.cm; paul@ltdd.cm", messageEmails: "", lowStockEmails: "stock@ltdd.cm" }),
    );

    expect(parsed).toEqual({ orderEmails: ["awa@ltdd.cm", "paul@ltdd.cm"], messageEmails: [], lowStockEmails: ["stock@ltdd.cm"] });
  });

  it("turns the session idle delay into a number and refuses an empty or non numeric one", () => {
    expect(SETTINGS_SCHEMAS.security.parse(form({ sessionIdleMinutes: "45" }))).toEqual({ sessionIdleMinutes: 45 });
    expect(SETTINGS_SCHEMAS.security.safeParse(form({ sessionIdleMinutes: "" })).success).toBe(false);
    expect(SETTINGS_SCHEMAS.security.safeParse(form({ sessionIdleMinutes: "abc" })).success).toBe(false);
  });

  it("refuses a theme outside dark and light", () => {
    expect(SETTINGS_SCHEMAS.appearance.safeParse(form({ defaultTheme: "blue", accentColor: "#FCD116" })).success).toBe(false);
  });

  it("knows the eight groups and refuses any other", () => {
    expect(settingsGroupSchema.safeParse("whatsapp").success).toBe(true);
    expect(settingsGroupSchema.safeParse("integrations").success).toBe(false);
    expect(settingsGroupSchema.safeParse("__proto__").success).toBe(false);
  });

  it("accepts a known provider only, with an optional secret", () => {
    expect(integrationSchema.parse({ provider: "meta", identifier: " 123 " })).toEqual({ provider: "meta", identifier: "123" });
    expect(integrationSchema.safeParse({ provider: "myspace", identifier: "1" }).success).toBe(false);
  });

  it("has no X integration: the network stays manual", () => {
    expect(integrationSchema.safeParse({ provider: "x", identifier: "1", secret: "s" }).success).toBe(false);
  });
});
