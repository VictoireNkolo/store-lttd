import { DomainError } from "@/shared/kernel/errors";

export class SuperAdminRequired extends DomainError {
  constructor() {
    super("SUPER_ADMIN_REQUIRED", "Only a Super administrator can change this setting.");
  }
}

export class InvalidSetting extends DomainError {
  constructor(readonly field: string) {
    super("INVALID_SETTING", `Invalid value for ${field}.`);
  }
}

export class IntegrationSecretRequired extends DomainError {
  constructor(readonly provider: string) {
    super("INTEGRATION_SECRET_REQUIRED", `The ${provider} secret is required the first time.`);
  }
}
