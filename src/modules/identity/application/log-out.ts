import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";

type Dependencies = { sessions: SessionRepository; tokens: SecretTokens; auditLog: AuditLog };

export class LogOut {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { sessionToken: string | undefined; userId: string | null; ip: string | null }): Promise<void> {
    if (!input.sessionToken) return;
    await this.deps.sessions.delete(this.deps.tokens.hash(input.sessionToken));
    if (input.userId) {
      await this.deps.auditLog.record({ userId: input.userId, action: "auth.logout", module: "auth", ip: input.ip ?? undefined });
    }
  }
}
