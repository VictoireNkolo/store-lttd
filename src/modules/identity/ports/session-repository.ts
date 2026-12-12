export type StoredSession = {
  id: string;
  userId: string;
  expiresAt: Date;
  lastActivityAt: Date;
  ip: string | null;
  userAgent: string | null;
};

// Sessions are stored by the hash of their token, never by the token itself.
export interface SessionRepository {
  create(session: StoredSession): Promise<void>;
  findById(id: string): Promise<StoredSession | null>;
  touch(id: string, at: Date): Promise<void>;
  delete(id: string): Promise<void>;
  deleteAllForUser(userId: string, exceptId?: string): Promise<void>;
}
