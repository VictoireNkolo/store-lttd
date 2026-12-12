import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { SecretCipher } from "../../ports/secret-cipher";

const VERSION = "v1:";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

// AES-256-GCM. Stored form: `v1:` + base64(nonce | authentication tag | ciphertext).
export class AesGcmSecretCipher implements SecretCipher {
  private readonly key: Buffer;

  constructor(base64Key: string) {
    this.key = Buffer.from(base64Key, "base64");
    if (this.key.length !== KEY_BYTES) throw new Error("ENCRYPTION_KEY must be 32 bytes encoded in base64 (openssl rand -base64 32).");
  }

  encrypt(plainText: string): string {
    const nonce = randomBytes(NONCE_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, nonce);
    const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
    return `${VERSION}${Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64")}`;
  }

  decrypt(payload: string): string {
    if (!payload.startsWith(VERSION)) throw new Error("Unknown secret format.");
    const raw = Buffer.from(payload.slice(VERSION.length), "base64");
    const nonce = raw.subarray(0, NONCE_BYTES);
    const tag = raw.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES);
    const decipher = createDecipheriv("aes-256-gcm", this.key, nonce);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(raw.subarray(NONCE_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
  }
}

// The application starts and builds without ENCRYPTION_KEY; handling a secret without it fails loudly.
export class LazySecretCipher implements SecretCipher {
  private cipher: AesGcmSecretCipher | null = null;

  constructor(private readonly readKey: () => string | undefined) {}

  encrypt(plainText: string): string {
    return this.resolve().encrypt(plainText);
  }

  decrypt(payload: string): string {
    return this.resolve().decrypt(payload);
  }

  private resolve(): AesGcmSecretCipher {
    this.cipher ??= new AesGcmSecretCipher(this.readKey() ?? "");
    return this.cipher;
  }
}
