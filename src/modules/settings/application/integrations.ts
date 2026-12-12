// Credentials of the social networks' developer applications, typed in Settings > Integrations (decision D11).
export const INTEGRATION_PROVIDERS = ["meta", "tiktok", "x"] as const;

export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

// What the identifier and the secret are called by each provider (labels live in messages/fr.json).
export const INTEGRATION_FIELDS: Record<IntegrationProvider, { identifier: string; secret: string }> = {
  meta: { identifier: "appId", secret: "appSecret" },
  tiktok: { identifier: "clientKey", secret: "clientSecret" },
  x: { identifier: "apiKey", secret: "apiSecret" },
};

export const INTEGRATIONS_KEY = "integrations";

// Stored form: the secret is always encrypted.
export type StoredIntegrations = Partial<Record<IntegrationProvider, { identifier: string; encryptedSecret: string }>>;

// Form handed to the browser: the secret is only reported as configured.
export type IntegrationView = { provider: IntegrationProvider; identifier: string; secretConfigured: boolean };
