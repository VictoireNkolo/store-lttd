import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { PasswordHasher } from "../ports/password-hasher";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";
import type { AdminActor } from "./admin-actor";
import { SamePassword, WrongCurrentPassword } from "./auth-errors";
import { assertPasswordPolicy } from "./password-policy";

type Dependencies = {
  users: UserRepository;
  sessions: SessionRepository;
  tokens: SecretTokens;
  hasher: PasswordHasher;
  auditLog: AuditLog;
};

type Input = {
  actor: AdminActor;
  sessionToken: string;
  currentPassword: string;
  newPassword: string;
  ip: string | null;
};

export class ChangeOwnPassword {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: Input): Promise<void> {
    const credentials = await this.deps.users.findCredentialsByEmail(input.actor.email);
    if (!credentials || !(await this.deps.hasher.verify(credentials.passwordHash, input.currentPassword))) {
      throw new WrongCurrentPassword();
    }
    if (input.newPassword === input.currentPassword) throw new SamePassword();

    assertPasswordPolicy(input.newPassword);

    const userId = input.actor.userId;
    await this.deps.users.updatePassword(userId, await this.deps.hasher.hash(input.newPassword), userId);
    await this.deps.sessions.deleteAllForUser(userId, this.deps.tokens.hash(input.sessionToken));
    await this.deps.auditLog.record({
      userId,
      action: "auth.password_changed",
      module: "auth",
      entityType: "User",
      entityId: userId,
      ip: input.ip ?? undefined,
    });
  }
}
