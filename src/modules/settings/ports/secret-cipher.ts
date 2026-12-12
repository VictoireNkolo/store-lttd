// Reversible encryption of secrets stored in the database (AES-256-GCM, key from ENCRYPTION_KEY).
export interface SecretCipher {
  encrypt(plainText: string): string;
  decrypt(payload: string): string;
}
