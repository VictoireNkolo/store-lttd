import { DEFAULT_ROLE_PERMISSIONS, ROLE_CODES, SUPER_ADMIN_CODE, type RoleCode, type RolePermissions } from "../application/permissions";
import type { NewUser, Role, User, UserCredentials, UserStatus, UserWithRole } from "../application/user";
import type { OneTimeTokenRepository, StoredOneTimeToken } from "../ports/one-time-token-repository";
import type { PasswordHasher } from "../ports/password-hasher";
import type { PasswordResetNotifier } from "../ports/password-reset-notifier";
import type { RoleRepository } from "../ports/role-repository";
import type { SecretToken, SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository, StoredSession } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";

type StoredUser = User & { passwordHash: string; failedAttempts: number; lockedUntil: Date | null; lastLoginAt: Date | null };

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, StoredUser>();
  private sequence = 0;

  constructor(private readonly roles: InMemoryRoleRepository = InMemoryRoleRepository.withDefaultRoles()) {}

  async findByEmail(email: string): Promise<User | null> {
    const found = this.byEmail(email);
    return found ? toUser(found) : null;
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const found = this.byEmail(email);
    if (!found) return null;
    return { user: toUser(found), passwordHash: found.passwordHash, failedAttempts: found.failedAttempts, lockedUntil: found.lockedUntil };
  }

  async findWithRoleById(userId: string): Promise<UserWithRole | null> {
    const found = this.users.get(userId);
    const role = found ? this.roles.byId(found.roleId) : undefined;
    return found && role ? { ...toUser(found), role } : null;
  }

  async create(user: NewUser): Promise<User> {
    this.sequence += 1;
    const stored: StoredUser = { ...toUser({ ...user, id: `user-${this.sequence}` }), passwordHash: user.passwordHash, failedAttempts: 0, lockedUntil: null, lastLoginAt: null };
    this.users.set(stored.id, stored);
    return toUser(stored);
  }

  async recordFailedAttempt(userId: string, failedAttempts: number, lockedUntil: Date | null): Promise<void> {
    this.update(userId, { failedAttempts, lockedUntil });
  }

  async recordSuccessfulLogin(userId: string, at: Date): Promise<void> {
    this.update(userId, { failedAttempts: 0, lockedUntil: null, lastLoginAt: at });
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    this.update(userId, { passwordHash, mustChangePassword: false, failedAttempts: 0, lockedUntil: null });
  }

  async updateProfile(userId: string, profile: { name: string; roleId: string }): Promise<void> {
    this.update(userId, { name: profile.name, roleId: profile.roleId });
  }

  async setStatus(userId: string, status: UserStatus, _updatedBy?: string): Promise<void> {
    this.update(userId, { status });
  }

  async lockActiveSuperAdminIds(): Promise<string[]> {
    return [...this.users.values()]
      .filter((user) => user.status === "active" && this.roles.byId(user.roleId)?.code === SUPER_ADMIN_CODE)
      .map((user) => user.id);
  }

  stored(userId: string): StoredUser | undefined {
    return this.users.get(userId);
  }

  passwordHashOf(userId: string): string | undefined {
    return this.users.get(userId)?.passwordHash;
  }

  update(userId: string, changes: Partial<StoredUser>): void {
    const found = this.users.get(userId);
    if (found) this.users.set(userId, { ...found, ...changes });
  }

  private byEmail(email: string): StoredUser | undefined {
    return [...this.users.values()].find((user) => user.email === email);
  }
}

export class InMemoryRoleRepository implements RoleRepository {
  constructor(private readonly roles: Role[] = []) {}

  static withDefaultRoles(): InMemoryRoleRepository {
    return new InMemoryRoleRepository(
      ROLE_CODES.map((code) => ({ id: `role-${code}`, code, name: code, permissions: DEFAULT_ROLE_PERMISSIONS[code] })),
    );
  }

  async findByCode(code: RoleCode): Promise<Role | null> {
    return this.roles.find((role) => role.code === code) ?? null;
  }

  async findById(id: string): Promise<Role | null> {
    return this.byId(id) ?? null;
  }

  async list(): Promise<Role[]> {
    return [...this.roles];
  }

  async create(role: Omit<Role, "id">): Promise<Role> {
    const created = { ...role, id: `role-${role.code}` };
    this.roles.push(created);
    return created;
  }

  async updatePermissions(id: string, permissions: RolePermissions): Promise<void> {
    const index = this.roles.findIndex((role) => role.id === id);
    const found = this.roles[index];
    if (found) this.roles[index] = { ...found, permissions };
  }

  byId(id: string): Role | undefined {
    return this.roles.find((role) => role.id === id);
  }
}

export class InMemorySessionRepository implements SessionRepository {
  readonly sessions = new Map<string, StoredSession>();

  async create(session: StoredSession): Promise<void> {
    this.sessions.set(session.id, session);
  }

  async findById(id: string): Promise<StoredSession | null> {
    return this.sessions.get(id) ?? null;
  }

  async touch(id: string, at: Date): Promise<void> {
    const found = this.sessions.get(id);
    if (found) this.sessions.set(id, { ...found, lastActivityAt: at });
  }

  async delete(id: string): Promise<void> {
    this.sessions.delete(id);
  }

  async deleteAllForUser(userId: string, exceptId?: string): Promise<void> {
    for (const [id, session] of this.sessions) {
      if (session.userId === userId && id !== exceptId) this.sessions.delete(id);
    }
  }

  forUser(userId: string): StoredSession[] {
    return [...this.sessions.values()].filter((session) => session.userId === userId);
  }
}

export class InMemoryOneTimeTokenRepository implements OneTimeTokenRepository {
  readonly tokens: StoredOneTimeToken[] = [];

  async create(token: Omit<StoredOneTimeToken, "id" | "usedAt">): Promise<void> {
    this.tokens.push({ ...token, id: `token-${this.tokens.length + 1}`, usedAt: null });
  }

  async findByHash(tokenHash: string): Promise<StoredOneTimeToken | null> {
    return this.tokens.find((token) => token.tokenHash === tokenHash) ?? null;
  }

  async markUsed(id: string, at: Date): Promise<void> {
    const found = this.tokens.find((token) => token.id === id);
    if (found) found.usedAt = at;
  }
}

export class FakePasswordHasher implements PasswordHasher {
  dummyVerifications = 0;

  async hash(password: string): Promise<string> {
    return `hashed:${password}`;
  }

  async verify(hash: string, password: string): Promise<boolean> {
    return hash === `hashed:${password}`;
  }

  async verifyDummy(): Promise<void> {
    this.dummyVerifications += 1;
  }
}

export class SequentialSecretTokens implements SecretTokens {
  private sequence = 0;

  generate(): SecretToken {
    this.sequence += 1;
    const token = `token-${this.sequence}`;
    return { token, hash: this.hash(token) };
  }

  hash(token: string): string {
    return `sha256:${token}`;
  }
}

export class RecordingResetNotifier implements PasswordResetNotifier {
  readonly sent: { email: string; link: string }[] = [];

  async sendResetLink(recipient: { email: string; name: string }, link: string): Promise<void> {
    this.sent.push({ email: recipient.email, link });
  }
}

function toUser(user: User): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleId: user.roleId,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
  };
}
