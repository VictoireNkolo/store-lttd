import { describe, expect, it } from "vitest";
import { fixedClock } from "@/shared/kernel/clock";
import type { CredentialRetention } from "../ports/credential-retention";
import { PurgeExpiredCredentials } from "./purge-expired-credentials";

type Session = { expiresAt: Date; lastActivityAt: Date };
type Token = { expiresAt: Date; usedAt: Date | null };

class InMemoryCredentialRetention implements CredentialRetention {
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

const NOW = new Date("2026-12-15T10:00:00Z");
const at = (iso: string) => new Date(iso);

function setUp() {
  const retention = new InMemoryCredentialRetention();
  const task = new PurgeExpiredCredentials({ retention, clock: fixedClock(NOW), idleTimeoutMinutes: async () => 30 });
  return { retention, task };
}

describe("PurgeExpiredCredentials", () => {
  it("[BO-01.4] purges the sessions past their end date or idle for longer than the delay, and keeps the live ones", async () => {
    const { retention, task } = setUp();
    retention.sessions = [
      { expiresAt: at("2026-12-15T09:00:00Z"), lastActivityAt: at("2026-12-15T09:50:00Z") },
      { expiresAt: at("2026-12-16T09:00:00Z"), lastActivityAt: at("2026-12-15T09:00:00Z") },
      { expiresAt: at("2026-12-16T09:00:00Z"), lastActivityAt: at("2026-12-15T09:45:00Z") },
    ];
    expect(await task.execute()).toEqual({ sessions: 2, tokens: 0 });
    expect(retention.sessions).toHaveLength(1);
  });

  it("purges the expired and the used one-time links and keeps the pending ones", async () => {
    const { retention, task } = setUp();
    retention.tokens = [
      { expiresAt: at("2026-12-15T09:00:00Z"), usedAt: null },
      { expiresAt: at("2026-12-15T11:00:00Z"), usedAt: at("2026-12-15T09:30:00Z") },
      { expiresAt: at("2026-12-15T11:00:00Z"), usedAt: null },
    ];
    expect(await task.execute()).toEqual({ sessions: 0, tokens: 2 });
    expect(retention.tokens).toHaveLength(1);
  });

  it("is idempotent", async () => {
    const { retention, task } = setUp();
    retention.sessions = [{ expiresAt: at("2026-12-01T00:00:00Z"), lastActivityAt: at("2026-12-01T00:00:00Z") }];
    await task.execute();
    expect(await task.execute()).toEqual({ sessions: 0, tokens: 0 });
  });
});
