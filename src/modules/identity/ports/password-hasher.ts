export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
  // Spends the same time as a real verification, so unknown e-mails cannot be detected by timing.
  verifyDummy(password: string): Promise<void>;
}
