import { isEmail, isValidWhatsappNumber } from "./setting-rules";
import { InvalidSetting } from "./settings-errors";
import { ORDER_RETENTION_MONTHS } from "@/shared/kernel/retention";
import { ACCENT_COLORS, SEO_DESCRIPTION_MAX, SEO_TITLE_MAX, SEO_TITLE_PLACEHOLDER, RETENTION_LIMITS, isValidSessionIdleMinutes, type SettingsGroup, type SettingsValues } from "./settings-groups";

function requireText(field: string, value: string, max: number): void {
  if (value.trim() === "" || value.length > max) throw new InvalidSetting(field);
}

function limitText(field: string, value: string, max: number): void {
  if (value.length > max) throw new InvalidSetting(field);
}

function requireInteger(field: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) throw new InvalidSetting(field);
}

function requireHttpUrl(field: string, value: string): void {
  if (value === "") return;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new InvalidSetting(field);
  } catch {
    throw new InvalidSetting(field);
  }
}

function requireEmails(field: string, values: string[]): void {
  if (values.length > 10 || !values.every(isEmail)) throw new InvalidSetting(field);
}

type Validators = { [G in SettingsGroup]: (values: SettingsValues[G]) => void };

// Business invariants of each group; the form layer only coerces the raw input.
const VALIDATORS: Validators = {
  identity: (values) => {
    requireText("shopName", values.shopName, 120);
    limitText("brandMotto", values.brandMotto, 200);
    limitText("logoDarkUrl", values.logoDarkUrl, 500);
    limitText("logoLightUrl", values.logoLightUrl, 500);
    limitText("faviconUrl", values.faviconUrl, 500);
  },
  contactDetails: (values) => {
    limitText("phone", values.phone, 40);
    limitText("whatsappDisplay", values.whatsappDisplay, 40);
    if (values.email !== "" && !isEmail(values.email)) throw new InvalidSetting("email");
    limitText("address", values.address, 300);
    limitText("hours", values.hours, 300);
    requireHttpUrl("mapUrl", values.mapUrl);
  },
  whatsapp: (values) => {
    if (!isValidWhatsappNumber(values.number)) throw new InvalidSetting("number");
    limitText("introduction", values.introduction, 500);
    limitText("closing", values.closing, 500);
  },
  commerce: (values) => {
    requireText("currency", values.currency, 8);
    if (!/^[A-Z]{2,6}$/.test(values.referencePrefix)) throw new InvalidSetting("referencePrefix");
    requireInteger("requestExpirationDays", values.requestExpirationDays, 1, 60);
    requireInteger("lowStockThreshold", values.lowStockThreshold, 0, 1000);
  },
  appearance: (values) => {
    if (values.defaultTheme !== "dark" && values.defaultTheme !== "light") throw new InvalidSetting("defaultTheme");
    if (!(ACCENT_COLORS as readonly string[]).includes(values.accentColor)) throw new InvalidSetting("accentColor");
  },
  seo: (values) => {
    requireText("defaultTitle", values.defaultTitle, SEO_TITLE_MAX);
    requireText("titleTemplate", values.titleTemplate, 80);
    if (!values.titleTemplate.includes(SEO_TITLE_PLACEHOLDER)) throw new InvalidSetting("titleTemplate");
    requireText("defaultDescription", values.defaultDescription, SEO_DESCRIPTION_MAX);
  },
  notifications: (values) => {
    requireEmails("orderEmails", values.orderEmails);
    requireEmails("messageEmails", values.messageEmails);
    requireEmails("lowStockEmails", values.lowStockEmails);
  },
  maintenance: (values) => {
    limitText("message", values.message, 500);
    if (values.active && values.message.trim() === "") throw new InvalidSetting("message");
  },
  retention: (values) => {
    requireInteger("ordersMonths", values.ordersMonths, ORDER_RETENTION_MONTHS.min, ORDER_RETENTION_MONTHS.max);
    for (const field of ["contactMessagesMonths", "auditMonths"] as const) {
      requireInteger(field, values[field], RETENTION_LIMITS.months.min, RETENTION_LIMITS.months.max);
    }
    for (const field of ["trashDays", "orphanMediaDays", "readNotificationsDays"] as const) {
      requireInteger(field, values[field], RETENTION_LIMITS.days.min, RETENTION_LIMITS.days.max);
    }
    // The journal is the proof of what was done to the orders: it must not be kept longer than them (the order
    // deletion is journalised, and the journal of a deleted order would outlive its subject).
    if (values.auditMonths > values.ordersMonths) throw new InvalidSetting("auditMonths");
  },
  security: (values) => {
    if (!isValidSessionIdleMinutes(values.sessionIdleMinutes)) throw new InvalidSetting("sessionIdleMinutes");
  },
};

export function validateSettings<G extends SettingsGroup>(group: G, values: SettingsValues[G]): void {
  VALIDATORS[group](values);
}
