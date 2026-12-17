import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";
import { AesGcmSecretCipher } from "../../src/modules/settings/adapters/out/aes-gcm-secret-cipher";
import { INTEGRATIONS_KEY, type StoredIntegrations } from "../../src/modules/settings/application/integrations";
import { orderRetentionMonths } from "../../src/shared/kernel/retention";
import { DEFAULT_SETTINGS, isValidSessionIdleMinutes, type SettingsValues } from "../../src/modules/settings/application/settings-groups";
import { parseEmailList } from "../../src/modules/settings/application/setting-rules";

// French keys of maquette/data/contenus.json → `parametres` become English settings (docs/commun/02 §5).
// Existing records are never overwritten: an administrator's changes survive a new seed.

type Source = {
  parametres: {
    identite: { nom: string; devise_marque: string };
    coordonnees: { telephone: string; whatsapp: string; email: string; adresse: string; horaires: string; localisation: string };
    whatsapp: { numero: string; intro: string; fin: string };
    commerce: { devise: string; prefixe: string; expiration_jours: number; seuil_stock_faible: number };
    apparence: { theme: string; animations: boolean; accent: string };
    notifications: { emails: string };
    maintenance: { active: boolean; message: string };
    referencement: { titre_defaut: string; description_defaut: string; indexation: boolean };
  };
};

function fromSource(source: Source["parametres"]): SettingsValues {
  const notified = parseEmailList(source.notifications.emails);
  return {
    identity: { ...DEFAULT_SETTINGS.identity, shopName: source.identite.nom, brandMotto: source.identite.devise_marque },
    contactDetails: {
      phone: source.coordonnees.telephone,
      whatsappDisplay: source.coordonnees.whatsapp,
      email: source.coordonnees.email,
      address: source.coordonnees.adresse,
      hours: source.coordonnees.horaires,
      mapUrl: source.coordonnees.localisation,
    },
    whatsapp: { number: source.whatsapp.numero, introduction: source.whatsapp.intro, closing: source.whatsapp.fin },
    commerce: {
      currency: source.commerce.devise,
      referencePrefix: source.commerce.prefixe,
      requestExpirationDays: source.commerce.expiration_jours,
      lowStockThreshold: source.commerce.seuil_stock_faible,
    },
    appearance: {
      defaultTheme: source.apparence.theme === "clair" ? "light" : "dark",
      accentColor: source.apparence.accent.toUpperCase(),
      animationsEnabled: source.apparence.animations,
    },
    seo: { ...DEFAULT_SETTINGS.seo, defaultTitle: source.referencement.titre_defaut, defaultDescription: source.referencement.description_defaut, allowIndexing: source.referencement.indexation },
    notifications: { orderEmails: notified, messageEmails: notified, lowStockEmails: notified },
    maintenance: source.maintenance,
    security: { sessionIdleMinutes: initialSessionIdleMinutes() },
    retention: initialRetention(),
  };
}

// `SESSION_IDLE_MINUTES` is only the initial value: once seeded, the Super administrator edits it in Paramètres.
function initialSessionIdleMinutes(): number {
  const fromEnvironment = Number(process.env.SESSION_IDLE_MINUTES);
  return isValidSessionIdleMinutes(fromEnvironment) ? fromEnvironment : DEFAULT_SETTINGS.security.sessionIdleMinutes;
}

// `RETENTION_*` are only initial values (decision D12): once seeded, the Super administrator edits them in Paramètres.
function initialRetention(): SettingsValues["retention"] {
  const read = (name: string, fallback: number): number => {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value >= 1 ? value : fallback;
  };
  const defaults = DEFAULT_SETTINGS.retention;
  const ordersMonths = orderRetentionMonths(read("RETENTION_ORDERS_MONTHS", defaults.ordersMonths));
  return {
    ordersMonths,
    contactMessagesMonths: read("RETENTION_MESSAGES_MONTHS", defaults.contactMessagesMonths),
    // The journal never outlives the orders.
    auditMonths: Math.min(read("RETENTION_AUDIT_MONTHS", defaults.auditMonths), ordersMonths),
    trashDays: read("RETENTION_TRASH_DAYS", defaults.trashDays),
    orphanMediaDays: read("RETENTION_ORPHAN_MEDIA_DAYS", defaults.orphanMediaDays),
    readNotificationsDays: read("RETENTION_READ_NOTIFICATIONS_DAYS", defaults.readNotificationsDays),
  };
}

// D11: the `.env` credentials are only initial values; once stored, the admin screen owns them.
async function seedIntegrations(prisma: PrismaClient): Promise<number> {
  const key = process.env.ENCRYPTION_KEY;
  const provided = [
    ["meta", process.env.META_APP_ID, process.env.META_APP_SECRET],
    ["tiktok", process.env.TIKTOK_CLIENT_KEY, process.env.TIKTOK_CLIENT_SECRET],
  ] as const;
  const usable = provided.filter(([, identifier, secret]) => identifier && secret);
  if (!key || usable.length === 0) return 0;

  const existing = await prisma.setting.findUnique({ where: { key: INTEGRATIONS_KEY } });
  if (existing) return 0;

  const cipher = new AesGcmSecretCipher(key);
  const value: StoredIntegrations = {};
  for (const [provider, identifier, secret] of usable) {
    value[provider] = { identifier: identifier ?? "", encryptedSecret: cipher.encrypt(secret ?? "") };
  }
  await prisma.setting.create({ data: { key: INTEGRATIONS_KEY, value } });
  return usable.length;
}

export async function seedSettings(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as Source;
  const groups = fromSource(source.parametres);

  for (const [key, value] of Object.entries(groups)) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }
  const integrations = await seedIntegrations(prisma);
  console.log(`settings: ${Object.keys(groups).length} groups seeded, ${integrations} integration(s) imported from the environment.`);
}
