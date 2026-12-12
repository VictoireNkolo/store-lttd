export type OneTimeTokenPurpose = "passwordReset" | "activation";

export type StoredOneTimeToken = {
  id: string;
  userId: string;
  purpose: OneTimeTokenPurpose;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
};

export interface OneTimeTokenRepository {
  create(token: Omit<StoredOneTimeToken, "id" | "usedAt">): Promise<void>;
  findByHash(tokenHash: string): Promise<StoredOneTimeToken | null>;
  markUsed(id: string, at: Date): Promise<void>;
}
