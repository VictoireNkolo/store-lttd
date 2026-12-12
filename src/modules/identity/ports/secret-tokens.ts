export type SecretToken = { token: string; hash: string };

// 256-bit random tokens for sessions and one-time links; only the hash is ever stored.
export interface SecretTokens {
  generate(): SecretToken;
  hash(token: string): string;
}
