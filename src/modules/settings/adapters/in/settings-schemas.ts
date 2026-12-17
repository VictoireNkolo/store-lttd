import { z } from "zod";
import { INTEGRATION_PROVIDERS } from "../../application/integrations";
import { parseEmailList } from "../../application/setting-rules";
import { SETTINGS_GROUPS, type SettingsGroup, type SettingsValues } from "../../application/settings-groups";

// The forms only coerce the raw input into typed values. The business rules (number format, prefix,
// thresholds…) are enforced by the application layer, so that no other entry point can bypass them.
const text = z.string().trim();
const flag = z.preprocess((value) => value === "on" || value === true, z.boolean());
const integer = z.preprocess((value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN), z.number());
const emailList = z.preprocess((value) => (typeof value === "string" ? parseEmailList(value) : []), z.array(z.string()));

export const SETTINGS_SCHEMAS: { [G in SettingsGroup]: z.ZodType<SettingsValues[G], unknown> } = {
  identity: z.object({ shopName: text, brandMotto: text, logoDarkUrl: text, logoLightUrl: text, faviconUrl: text }),
  contactDetails: z.object({ phone: text, whatsappDisplay: text, email: text.toLowerCase(), address: text, hours: text, mapUrl: text }),
  whatsapp: z.object({ number: text, introduction: text, closing: text }),
  commerce: z.object({
    currency: text,
    referencePrefix: text.toUpperCase(),
    requestExpirationDays: integer,
    lowStockThreshold: integer,
  }),
  appearance: z.object({ defaultTheme: z.enum(["dark", "light"]), accentColor: text.toUpperCase(), animationsEnabled: flag }),
  seo: z.object({ defaultTitle: text, titleTemplate: text, defaultDescription: text, defaultImageId: z.preprocess((value) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null), z.string().nullable()), allowIndexing: flag }),
  notifications: z.object({ orderEmails: emailList, messageEmails: emailList, lowStockEmails: emailList }),
  maintenance: z.object({ active: flag, message: text }),
  security: z.object({ sessionIdleMinutes: integer }),
  retention: z.object({ ordersMonths: integer, contactMessagesMonths: integer, auditMonths: integer, trashDays: integer, orphanMediaDays: integer, readNotificationsDays: integer }),
};

export const settingsGroupSchema = z.enum(SETTINGS_GROUPS);

export const integrationSchema = z.object({
  provider: z.enum(INTEGRATION_PROVIDERS),
  identifier: text.max(500),
  secret: z.string().max(500).optional(),
});

// Quick button: "true" brings the storefront back online, "false" takes it offline (maintenance).
export const storefrontOnlineSchema = z.object({ online: z.enum(["true", "false"]).transform((value) => value === "true") });
