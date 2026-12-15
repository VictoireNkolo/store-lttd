import type { CredentialRetention } from "../ports/credential-retention";

export type Session = { expiresAt: Date; lastActivityAt: Date };
export type Token = { expiresAt: Date; usedAt: Date | null };

export class InMemoryCredentialRetention implements CredentialRetention {
  sessions: Session[] = [];
  tokens: Token[] = [];

  async deleteExpiredSessions({ now, idleBefore }: { now: Date; idleBefore: Date }): Promise<number> {
    const before = this.sessions.length;
    this.sessions = this.sessions.filter((session) => session.expiresAt > now && session.lastActivityAt >= idleBefore);
    return before - this.sessions.length;
  }

  async deleteSpentTokens(now: Date): Promise<number> {
    const before = this.tokens.length;
    this.tokens = this.tokens.filter((token) => token.expiresAt > now && token.usedAt === null);
    return before - this.tokens.length;
  }
}
