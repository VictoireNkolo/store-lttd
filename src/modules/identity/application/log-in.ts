import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import type { PasswordHasher } from "../ports/password-hasher";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";
import { InvalidCredentials, TooManyAttempts } from "./auth-errors";
import { addMinutes, type AuthPolicy } from "./auth-policy";
import { normalizeEmail } from "./user";

type Dependencies = {
  users: UserRepository;
  sessions: SessionRepository;
  hasher: PasswordHasher;
  tokens: SecretTokens;
  auditLog: AuditLog;
  clock: Clock;
  policy: AuthPolicy;
};

export type LogInInput = { email: string; password: string; ip: string | null; userAgent: string | null };

export type LogInResult = { sessionToken: string; mustChangePassword: boolean };

export const LOGIN_FAILED = "auth.login_failed";

export class LogIn {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: LogInInput): Promise<LogInResult> {
    const { users, hasher, auditLog, clock, policy } = this.deps;
    const now = clock.now();
    const email = normalizeEmail(input.email);

    if (input.ip && (await this.tooManyFailuresFrom(input.ip, now))) {
      await this.recordFailure(input, email, null, "rateLimited");
      throw new TooManyAttempts();
    }

    const credentials = await users.findCredentialsByEmail(email);
    if (!credentials || credentials.user.status !== "active") {
      await hasher.verifyDummy(input.password);
      await this.recordFailure(input, email, credentials?.user.id ?? null, credentials ? "disabled" : "unknownEmail");
      throw new InvalidCredentials();
    }

    const { user } = credentials;
    if (credentials.lockedUntil && credentials.lockedUntil > now) {
      await hasher.verifyDummy(input.password);
      await this.recordFailure(input, email, user.id, "locked");
      throw new InvalidCredentials();
    }

    if (!(await hasher.verify(credentials.passwordHash, input.password))) {
      const attempts = credentials.failedAttempts + 1;
      const locks = attempts >= policy.maxFailedAttempts;
      await users.recordFailedAttempt(user.id, locks ? 0 : attempts, locks ? addMinutes(now, policy.lockMinutes) : null);
      await this.recordFailure(input, email, user.id, "wrongPassword");
      if (locks) {
        await auditLog.record({ ...this.context(input, user.id), action: "auth.account_locked", entityType: "User", entityId: user.id });
      }
      throw new InvalidCredentials();
    }

    await users.recordSuccessfulLogin(user.id, now);
    const sessionToken = await this.openSession(input, user.id, now);
    await auditLog.record({ ...this.context(input, user.id), action: "auth.login_succeeded", entityType: "User", entityId: user.id });

    return { sessionToken, mustChangePassword: user.mustChangePassword };
  }

  private async openSession(input: LogInInput, userId: string, now: Date): Promise<string> {
    const { token, hash } = this.deps.tokens.generate();
    await this.deps.sessions.create({
      id: hash,
      userId,
      expiresAt: addMinutes(now, this.deps.policy.absoluteSessionHours * 60),
      lastActivityAt: now,
      ip: input.ip,
      userAgent: input.userAgent,
    });
    return token;
  }

  private async tooManyFailuresFrom(ip: string, now: Date): Promise<boolean> {
    const since = addMinutes(now, -this.deps.policy.ipFailureWindowMinutes);
    return (await this.deps.auditLog.count({ action: LOGIN_FAILED, ip, since })) >= this.deps.policy.ipFailureLimit;
  }

  private recordFailure(input: LogInInput, email: string, userId: string | null, reason: string): Promise<void> {
    return this.deps.auditLog.record({
      ...this.context(input, userId),
      action: LOGIN_FAILED,
      entityType: "User",
      entityId: userId ?? undefined,
      after: { email, reason },
    });
  }

  private context(input: LogInInput, userId: string | null) {
    return { userId, module: "auth", ip: input.ip ?? undefined, userAgent: input.userAgent ?? undefined };
  }
}
