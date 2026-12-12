export type AuditEntry = {
  userId: string | null;
  action: string;
  module: string;
  entityType?: string;
  entityId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
};

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "tokenhash",
  "encryptedtoken",
  "secret",
  "sessionid",
  "encryptedsecret",
  "appsecret",
  "clientsecret",
  "apisecret",
  "apikey",
]);

export function redactSensitive(value: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!value) return undefined;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !SENSITIVE_KEYS.has(key.toLowerCase()))
      .map(([key, nested]) => [key, isPlainObject(nested) ? redactSensitive(nested) : nested]),
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);
}
