import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import type { OneTimeTokenRepository } from "../ports/one-time-token-repository";
import type { PasswordHasher } from "../ports/password-hasher";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";
import { InvalidResetToken } from "./auth-errors";
import { assertPasswordPolicy } from "./password-policy";

type Dependencies = {
  users: UserRepository;
  sessions: SessionRepository;
  oneTimeTokens: OneTimeTokenRepository;
  tokens: SecretTokens;
  hasher: PasswordHasher;
  auditLog: AuditLog;
  clock: Clock;
};

// First connection of an invited user: the activation link (72 h, once) lets them choose their password.
export class ActivateAccount {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { token: string; newPassword: string; ip: string | null }): Promise<void> {
    const now = this.deps.clock.now();
    const stored = await this.deps.oneTimeTokens.findByHash(this.deps.tokens.hash(input.token));
    if (!stored || stored.purpose !== "activation" || stored.usedAt || stored.expiresAt <= now) throw new InvalidResetToken();

    const user = await this.deps.users.findWithRoleById(stored.userId);
    if (!user || user.status !== "active") throw new InvalidResetToken();

    assertPasswordPolicy(input.newPassword);

    await this.deps.users.updatePassword(user.id, await this.deps.hasher.hash(input.newPassword), user.id);
    await this.deps.oneTimeTokens.markUsed(stored.id, now);
    await this.deps.sessions.deleteAllForUser(user.id);
    await this.deps.auditLog.record({
      userId: user.id,
      action: "auth.account_activated",
      module: "auth",
      entityType: "User",
      entityId: user.id,
      ip: input.ip ?? undefined,
    });
  }
}
