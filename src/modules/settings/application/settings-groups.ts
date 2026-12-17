// Groups of settings of docs/back-office/10 §1. One stored record per group.
export const SETTINGS_GROUPS = [
  "identity",
  "contactDetails",
  "whatsapp",
  "commerce",
  "appearance",
  "seo",
  "notifications",
  "maintenance",
  "security",
  "retention",
] as const;

export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];

// The WhatsApp destination, the maintenance mode and the session policy are for the Super administrator only (BO-02 §2).
export const SUPER_ADMIN_ONLY_GROUPS: readonly SettingsGroup[] = ["whatsapp", "maintenance", "security", "retention"];

export function isSuperAdminOnly(group: SettingsGroup): boolean {
  return SUPER_ADMIN_ONLY_GROUPS.includes(group);
}

export type IdentitySettings = {
  shopName: string;
  brandMotto: string;
  logoDarkUrl: string;
  logoLightUrl: string;
  faviconUrl: string;
};

export type ContactDetailsSettings = {
  phone: string;
  whatsappDisplay: string;
  email: string;
  address: string;
  hours: string;
  mapUrl: string;
};

export type WhatsappSettings = {
  number: string;
  introduction: string;
  closing: string;
};

export type CommerceSettings = {
  currency: string;
  referencePrefix: string;
  requestExpirationDays: number;
  lowStockThreshold: number;
};

export type AppearanceSettings = {
  defaultTheme: "dark" | "light";
  accentColor: string;
  animationsEnabled: boolean;
};

// Defaults of the metadata of the public pages (docs/back-office/07 §6): a content without its own SEO uses them.
export type SeoSettings = {
  defaultTitle: string;
  // Applied to the title of every content; `%s` stands for the title of the content.
  titleTemplate: string;
  defaultDescription: string;
  defaultImageId: string | null;
  // Off: every page is sent with `noindex` and robots.txt disallows the whole site (pre-production).
  allowIndexing: boolean;
};

export type NotificationsSettings = {
  orderEmails: string[];
  messageEmails: string[];
  lowStockEmails: string[];
};

export type MaintenanceSettings = {
  active: boolean;
  message: string;
};

export type SecuritySettings = {
  sessionIdleMinutes: number;
};

// Retention durations (decision D12, docs/commun/05 §5), read by the scheduled tasks at each run.
export type RetentionSettings = {
  ordersMonths: number;
  contactMessagesMonths: number;
  auditMonths: number;
  trashDays: number;
  // A media that was used and no longer is, is deleted once it has been unused for this many days.
  orphanMediaDays: number;
  // Read admin notifications are deleted after this many days; unread ones are kept (decision of 17 Dec 2026).
  readNotificationsDays: number;
};

export const RETENTION_LIMITS = {
  months: { min: 1, max: 240 },
  days: { min: 1, max: 3650 },
} as const;

export type SettingsValues = {
  identity: IdentitySettings;
  contactDetails: ContactDetailsSettings;
  whatsapp: WhatsappSettings;
  commerce: CommerceSettings;
  appearance: AppearanceSettings;
  seo: SeoSettings;
  notifications: NotificationsSettings;
  maintenance: MaintenanceSettings;
  security: SecuritySettings;
  retention: RetentionSettings;
};

// Inactivity delay of an administration session (docs/back-office/01 §2, decision of 12 Dec 2026).
export const SESSION_IDLE_MINUTES_RANGE = { min: 5, max: 240 } as const;

export function isValidSessionIdleMinutes(value: number): boolean {
  return Number.isInteger(value) && value >= SESSION_IDLE_MINUTES_RANGE.min && value <= SESSION_IDLE_MINUTES_RANGE.max;
}

// Recommended lengths of the search result (docs/back-office/07 §6); the title and the description are cut beyond them.
export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;
export const SEO_TITLE_PLACEHOLDER = "%s";

// Accent colors allowed by the brand charter (docs/back-office/10 §1, Apparence).
export const ACCENT_COLORS = ["#FCD116", "#1DB97E", "#D7193A"] as const;

// Starting values of docs/commun/07 §2 and maquette/data/contenus.json. They apply until an administrator
// saves a group; environment variables only change what the composition root passes as initial values.
export const DEFAULT_SETTINGS: SettingsValues = {
  identity: {
    shopName: "Le Temps De Dieu (LTDD)",
    brandMotto: "Le Temps De Dieu n'est pas celui des Hommes.",
    logoDarkUrl: "/brand/ltdd-logo-white.svg",
    logoLightUrl: "/brand/ltdd-logo-black.svg",
    faviconUrl: "/icon.svg",
  },
  contactDetails: {
    phone: "+237 679 175 746",
    whatsappDisplay: "679 175 746",
    email: "",
    address: "Nouvelle route Tam-tam, Yaoundé, Cameroun",
    hours: "Lundi au samedi, horaires à renseigner",
    mapUrl: "",
  },
  whatsapp: {
    number: "237679175746",
    introduction: "Bonjour LTDD,",
    closing: "(Message envoyé depuis le site)",
  },
  commerce: {
    currency: "FCFA",
    referencePrefix: "CMD",
    requestExpirationDays: 7,
    lowStockThreshold: 2,
  },
  appearance: {
    defaultTheme: "dark",
    accentColor: "#FCD116",
    animationsEnabled: true,
  },
  seo: {
    defaultTitle: "Le Temps De Dieu (LTDD) · Streetwear camerounais, Yaoundé",
    titleTemplate: "%s | LTDD",
    defaultDescription: "Le Temps De Dieu n'est pas celui des Hommes. Streetwear camerounais, commande sur WhatsApp.",
    defaultImageId: null,
    allowIndexing: true,
  },
  notifications: {
    orderEmails: [],
    messageEmails: [],
    lowStockEmails: [],
  },
  maintenance: {
    active: false,
    message: "Le site revient très vite. Commandez sur WhatsApp au 679 175 746.",
  },
  security: {
    sessionIdleMinutes: 30,
  },
  retention: {
    ordersMonths: 12,
    contactMessagesMonths: 12,
    auditMonths: 12,
    trashDays: 30,
    orphanMediaDays: 30,
    readNotificationsDays: 30,
  },
};

export type InitialSettings = Partial<{ [G in SettingsGroup]: Partial<SettingsValues[G]> }>;

export function mergeSettings<G extends SettingsGroup>(group: G, initial: InitialSettings, stored: unknown): SettingsValues[G] {
  const storedValues = typeof stored === "object" && stored !== null ? (stored as Partial<SettingsValues[G]>) : {};
  return { ...DEFAULT_SETTINGS[group], ...initial[group], ...storedValues };
}
