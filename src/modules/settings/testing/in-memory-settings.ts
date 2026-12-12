import type { SecretCipher } from "../ports/secret-cipher";
import type { SettingsRepository } from "../ports/settings-repository";

export class InMemorySettingsRepository implements SettingsRepository {
  readonly records = new Map<string, unknown>();
  readonly updatedBy = new Map<string, string | null>();

  async find(key: string): Promise<unknown | null> {
    return this.records.get(key) ?? null;
  }

  async save(key: string, value: unknown, updatedBy: string | null): Promise<void> {
    this.records.set(key, structuredClone(value));
    this.updatedBy.set(key, updatedBy);
  }
}

// Reversible and recognizable in assertions: never a real cipher.
export class FakeSecretCipher implements SecretCipher {
  encrypt(plainText: string): string {
    return `enc:${[...plainText].reverse().join("")}`;
  }

  decrypt(payload: string): string {
    return [...payload.slice("enc:".length)].reverse().join("");
  }
}
