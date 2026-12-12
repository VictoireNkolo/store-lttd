import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import type { ActivationNotifier } from "../ports/activation-notifier";
import type { OneTimeTokenRepository } from "../ports/one-time-token-repository";
import type { PasswordHasher } from "../ports/password-hasher";
import type { PasswordResetNotifier } from "../ports/password-reset-notifier";
import type { RoleRepository } from "../ports/role-repository";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";
import { addMinutes } from "./auth-policy";
import { EmailAlreadyUsed } from "./create-super-admin";
import { isSuperAdminRole, SUPER_ADMIN_CODE } from "./permissions";
import {
  CannotChangeOwnRole,
  CannotDisableSelf,
  InvalidUserName,
  LastSuperAdmin,
  RoleNotFound,
  SuperAdminOnly,
  UserDisabled,
  UserNotFound,
} from "./user-admin-errors";
import { normalizeEmail } from "./user";

// Users and roles are managed by the Super administrator only (docs/back-office/10 §2). The module
// permission is checked by the caller; this rule lives here so it cannot be bypassed by another entry point.
export type UserAdminActor = { userId: string; roleCode: string };

export const USERS_AUDIT_MODULE = "users";
const MAX_NAME_LENGTH = 120;

export function assertSuperAdmin(actor: UserAdminActor): void {
  if (!isSuperAdminRole(actor.roleCode)) throw new SuperAdminOnly();
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (trimmed === "" || trimmed.length > MAX_NAME_LENGTH) throw new InvalidUserName();
  return trimmed;
}

type Reasoned = { ip: string | null };

type CreateUserDependencies = {
  users: UserRepository;
  roles: RoleRepository;
  oneTimeTokens: OneTimeTokenRepository;
  tokens: SecretTokens;
  hasher: PasswordHasher;
  auditLog: AuditLog;
  clock: Clock;
  activationHours: number;
};

export type CreateUserInput = Reasoned & { actor: UserAdminActor; name: string; email: string; roleId: string };

// Runs in a transaction: the user, the activation token and the journal entry are stored together.
// The e-mail is sent afterwards by InviteUser, never inside the transaction.
export class CreateUser {
  constructor(private readonly deps: CreateUserDependencies) {}

  async execute(input: CreateUserInput): Promise<{ userId: string; activationToken: string; email: string; name: string }> {
    assertSuperAdmin(input.actor);
    const name = cleanName(input.name);
    const email = normalizeEmail(input.email);
    if (await this.deps.users.findByEmail(email)) throw new EmailAlreadyUsed();
    const role = await this.deps.roles.findById(input.roleId);
    if (!role) throw new RoleNotFound();

    const { token, hash } = this.deps.tokens.generate();
    // Nobody knows this password: the account only opens through the activation link.
    const unusablePassword = this.deps.tokens.generate().token;
    const user = await this.deps.users.create({
      name,
      email,
      roleId: role.id,
      status: "active",
      mustChangePassword: true,
      passwordHash: await this.deps.hasher.hash(unusablePassword),
      createdBy: input.actor.userId,
    });

    await this.deps.oneTimeTokens.create({
      userId: user.id,
      purpose: "activation",
      tokenHash: hash,
      expiresAt: addMinutes(this.deps.clock.now(), this.deps.activationHours * 60),
    });
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "users.created",
      module: USERS_AUDIT_MODULE,
      entityType: "User",
      entityId: user.id,
      after: { name, email, role: role.code },
      ip: input.ip ?? undefined,
    });

    return { userId: user.id, activationToken: token, email, name };
  }
}

type UseCase<I, O> = { execute(input: I): Promise<O> };

type InviteDependencies = {
  createUser: UseCase<CreateUserInput, { userId: string; activationToken: string; email: string; name: string }>;
  notifier: ActivationNotifier;
  activationUrl: (token: string) => string;
};

// A failed send keeps the created user and is reported: "send a reset link" lets the administrator try again.
export class InviteUser {
  constructor(private readonly deps: InviteDependencies) {}

  async execute(input: CreateUserInput): Promise<{ userId: string; deliveryFailure?: unknown }> {
    const created = await this.deps.createUser.execute(input);
    try {
      await this.deps.notifier.sendActivationLink({ email: created.email, name: created.name }, this.deps.activationUrl(created.activationToken));
    } catch (error) {
      return { userId: created.userId, deliveryFailure: error };
    }
    return { userId: created.userId };
  }
}

// The last active Super administrator must always remain (BO-10.3). Rows are locked by the repository.
async function assertNotLastSuperAdmin(users: UserRepository, targetId: string): Promise<void> {
  const active = await users.lockActiveSuperAdminIds();
  if (active.length === 1 && active[0] === targetId) throw new LastSuperAdmin();
}

type UpdateUserDependencies = { users: UserRepository; roles: RoleRepository; auditLog: AuditLog };

export class UpdateUser {
  constructor(private readonly deps: UpdateUserDependencies) {}

  async execute(input: Reasoned & { actor: UserAdminActor; userId: string; name: string; roleId: string }): Promise<void> {
    assertSuperAdmin(input.actor);
    const name = cleanName(input.name);
    const target = await this.deps.users.findWithRoleById(input.userId);
    if (!target) throw new UserNotFound();
    const role = await this.deps.roles.findById(input.roleId);
    if (!role) throw new RoleNotFound();

    const roleChanges = role.id !== target.roleId;
    if (roleChanges && input.actor.userId === target.id) throw new CannotChangeOwnRole();
    if (roleChanges && target.role.code === SUPER_ADMIN_CODE) await assertNotLastSuperAdmin(this.deps.users, target.id);

    await this.deps.users.updateProfile(target.id, { name, roleId: role.id }, input.actor.userId);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "users.updated",
      module: USERS_AUDIT_MODULE,
      entityType: "User",
      entityId: target.id,
      before: { name: target.name, role: target.role.code },
      after: { name, role: role.code },
      ip: input.ip ?? undefined,
    });
  }
}

type DeactivateDependencies = { users: UserRepository; sessions: SessionRepository; auditLog: AuditLog };

// Deactivation replaces deletion so that the journal keeps its author (docs/back-office/10 §2).
export class DeactivateUser {
  constructor(private readonly deps: DeactivateDependencies) {}

  async execute(input: Reasoned & { actor: UserAdminActor; userId: string }): Promise<void> {
    assertSuperAdmin(input.actor);
    if (input.actor.userId === input.userId) throw new CannotDisableSelf();
    const target = await this.deps.users.findWithRoleById(input.userId);
    if (!target) throw new UserNotFound();
    if (target.status === "disabled") return;
    if (target.role.code === SUPER_ADMIN_CODE) await assertNotLastSuperAdmin(this.deps.users, target.id);

    await this.deps.users.setStatus(target.id, "disabled", input.actor.userId);
    await this.deps.sessions.deleteAllForUser(target.id);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "users.deactivated",
      module: USERS_AUDIT_MODULE,
      entityType: "User",
      entityId: target.id,
      before: { status: "active" },
      after: { status: "disabled" },
      ip: input.ip ?? undefined,
    });
  }
}

export class ReactivateUser {
  constructor(private readonly deps: { users: UserRepository; auditLog: AuditLog }) {}

  async execute(input: Reasoned & { actor: UserAdminActor; userId: string }): Promise<void> {
    assertSuperAdmin(input.actor);
    const target = await this.deps.users.findWithRoleById(input.userId);
    if (!target) throw new UserNotFound();
    if (target.status === "active") return;

    await this.deps.users.setStatus(target.id, "active", input.actor.userId);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "users.reactivated",
      module: USERS_AUDIT_MODULE,
      entityType: "User",
      entityId: target.id,
      before: { status: "disabled" },
      after: { status: "active" },
      ip: input.ip ?? undefined,
    });
  }
}

type SendResetLinkDependencies = {
  users: UserRepository;
  oneTimeTokens: OneTimeTokenRepository;
  tokens: SecretTokens;
  notifier: PasswordResetNotifier;
  auditLog: AuditLog;
  clock: Clock;
  resetMinutes: number;
  resetUrl: (token: string) => string;
};

// The administrator triggers the same one-hour link as the "forgotten password" page (BO-01.3).
export class SendResetLink {
  constructor(private readonly deps: SendResetLinkDependencies) {}

  async execute(input: Reasoned & { actor: UserAdminActor; userId: string }): Promise<void> {
    assertSuperAdmin(input.actor);
    const target = await this.deps.users.findWithRoleById(input.userId);
    if (!target) throw new UserNotFound();
    if (target.status !== "active") throw new UserDisabled();

    const { token, hash } = this.deps.tokens.generate();
    await this.deps.oneTimeTokens.create({
      userId: target.id,
      purpose: "passwordReset",
      tokenHash: hash,
      expiresAt: addMinutes(this.deps.clock.now(), this.deps.resetMinutes),
    });
    await this.deps.notifier.sendResetLink({ email: target.email, name: target.name }, this.deps.resetUrl(token));
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "users.reset_link_sent",
      module: USERS_AUDIT_MODULE,
      entityType: "User",
      entityId: target.id,
      ip: input.ip ?? undefined,
    });
  }
}
