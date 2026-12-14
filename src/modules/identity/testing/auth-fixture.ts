import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import type { Clock } from "@/shared/kernel/clock";
import { DEFAULT_AUTH_POLICY } from "../application/auth-policy";
import { ChangeOwnPassword } from "../application/change-own-password";
import { LogIn } from "../application/log-in";
import { LogOut } from "../application/log-out";
import { RequestPasswordReset, ResetPassword } from "../application/password-reset";
import type { RoleCode } from "../application/permissions";
import { ResolveSession } from "../application/resolve-session";
import {
  FakePasswordHasher,
  InMemoryOneTimeTokenRepository,
  InMemoryRoleRepository,
  InMemorySessionRepository,
  InMemoryUserRepository,
  RecordingResetNotifier,
  SequentialSecretTokens,
} from "./in-memory-identity";

export class MovableClock implements Clock {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current);
  }

  advanceMinutes(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60_000);
  }
}

export class AdjustableIdleTimeout {
  minutes = 30;

  readonly read = async (): Promise<number> => this.minutes;
}

export function authFixture() {
  const clock = new MovableClock(new Date("2026-12-12T09:00:00Z"));
  const roles = InMemoryRoleRepository.withDefaultRoles();
  const users = new InMemoryUserRepository(roles);
  const sessions = new InMemorySessionRepository();
  const oneTimeTokens = new InMemoryOneTimeTokenRepository();
  const hasher = new FakePasswordHasher();
  const tokens = new SequentialSecretTokens();
  const auditLog = new InMemoryAuditLog(() => clock.now());
  const notifier = new RecordingResetNotifier();
  const policy = DEFAULT_AUTH_POLICY;
  const idleTimeout = new AdjustableIdleTimeout();

  return {
    clock,
    roles,
    users,
    sessions,
    oneTimeTokens,
    hasher,
    tokens,
    auditLog,
    notifier,
    idleTimeout,
    logIn: new LogIn({ users, sessions, hasher, tokens, auditLog, clock, policy }),
    resolveSession: new ResolveSession({ users, sessions, tokens, clock, idleTimeoutMinutes: idleTimeout.read }),
    logOut: new LogOut({ sessions, tokens, auditLog }),
    requestPasswordReset: new RequestPasswordReset({
      users,
      oneTimeTokens,
      tokens,
      notifier,
      auditLog,
      clock,
      policy,
      resetUrl: (token) => `https://ltdd.test/admin/reinitialiser?token=${token}`,
    }),
    resetPassword: new ResetPassword({ users, sessions, oneTimeTokens, tokens, hasher, auditLog, clock }),
    changeOwnPassword: new ChangeOwnPassword({ users, sessions, tokens, hasher, auditLog }),

    async givenUser(options: { email?: string; password?: string; role?: RoleCode; mustChangePassword?: boolean } = {}) {
      const user = await users.create({
        name: "Awa",
        email: options.email ?? "awa@ltdd.cm",
        roleId: `role-${options.role ?? "SHOP_ADMIN"}`,
        status: "active",
        mustChangePassword: options.mustChangePassword ?? false,
        passwordHash: await hasher.hash(options.password ?? "tamtam2026x"),
        createdBy: null,
      });
      return user;
    },
  };
}

export const REQUEST = { ip: "41.202.10.1", userAgent: "vitest" };
