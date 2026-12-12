import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import type { OneTimeTokenRepository } from "../ports/one-time-token-repository";
import type { PasswordHasher } from "../ports/password-hasher";
import type { PasswordResetNotifier } from "../ports/password-reset-notifier";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";
import { InvalidResetToken } from "./auth-errors";
import { addMinutes, type AuthPolicy } from "./auth-policy";
import { assertPasswordPolicy } from "./password-policy";
import { normalizeEmail } from "./user";

type RequestDependencies = {
  users: UserRepository;
  oneTimeTokens: OneTimeTokenRepository;
  tokens: SecretTokens;
  notifier: PasswordResetNotifier;
  auditLog: AuditLog;
  clock: Clock;
  policy: AuthPolicy;
  resetUrl: (token: string) => string;
};

// Same outcome whether the account exists or not (BO-01 §2).
export class RequestPasswordReset {
  constructor(private readonly deps: RequestDependencies) {}

  async execute(input: { email: string; ip: string | null }): Promise<void> {
    const credentials = await this.deps.users.findCredentialsByEmail(normalizeEmail(input.email));
    if (!credentials || credentials.user.status !== "active") return;

    const { user } = credentials;
    const { token, hash } = this.deps.tokens.generate();
    await this.deps.oneTimeTokens.create({
      userId: user.id,
      purpose: "passwordReset",
      tokenHash: hash,
      expiresAt: addMinutes(this.deps.clock.now(), this.deps.policy.passwordResetMinutes),
    });
    await this.deps.notifier.sendResetLink({ email: user.email, name: user.name }, this.deps.resetUrl(token));
    await this.deps.auditLog.record({
      userId: user.id,
      action: "auth.password_reset_requested",
      module: "auth",
      entityType: "User",
      entityId: user.id,
      ip: input.ip ?? undefined,
    });
  }
}

type ResetDependencies = {
  users: UserRepository;
  sessions: SessionRepository;
  oneTimeTokens: OneTimeTokenRepository;
  tokens: SecretTokens;
  hasher: PasswordHasher;
  auditLog: AuditLog;
  clock: Clock;
};

export class ResetPassword {
  constructor(private readonly deps: ResetDependencies) {}

  async execute(input: { token: string; newPassword: string; ip: string | null }): Promise<void> {
    const now = this.deps.clock.now();
    const stored = await this.deps.oneTimeTokens.findByHash(this.deps.tokens.hash(input.token));
    if (!stored || stored.purpose !== "passwordReset" || stored.usedAt || stored.expiresAt <= now) {
      throw new InvalidResetToken();
    }

    assertPasswordPolicy(input.newPassword);

    await this.deps.users.updatePassword(stored.userId, await this.deps.hasher.hash(input.newPassword), stored.userId);
    await this.deps.oneTimeTokens.markUsed(stored.id, now);
    await this.deps.sessions.deleteAllForUser(stored.userId);
    await this.deps.auditLog.record({
      userId: stored.userId,
      action: "auth.password_reset",
      module: "auth",
      entityType: "User",
      entityId: stored.userId,
      ip: input.ip ?? undefined,
    });
  }
}
