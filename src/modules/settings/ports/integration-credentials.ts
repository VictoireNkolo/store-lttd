import type { IntegrationProvider } from "../application/integrations";

export type IntegrationCredentials = { identifier: string; secret: string };

// Public port for the social module (lot 13): decrypted application credentials, never sent to the browser.
export interface IntegrationCredentialsReader {
  get(provider: IntegrationProvider): Promise<IntegrationCredentials | null>;
}
