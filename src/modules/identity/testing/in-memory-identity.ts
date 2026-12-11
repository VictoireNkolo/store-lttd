import { DEFAULT_ROLE_PERMISSIONS, ROLE_CODES, type RoleCode } from "../application/permissions";
import type { NewUser, Role, User } from "../application/user";
import type { PasswordHasher } from "../ports/password-hasher";
import type { RoleRepository } from "../ports/role-repository";
import type { UserRepository } from "../ports/user-repository";

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User & { passwordHash: string }>();
  private sequence = 0;

  async findByEmail(email: string): Promise<User | null> {
    const found = [...this.users.values()].find((user) => user.email === email);
    return found ? withoutHash(found) : null;
  }

  async create(user: NewUser): Promise<User> {
    this.sequence += 1;
    const created = { ...user, id: `user-${this.sequence}` };
    this.users.set(created.id, created);
    return withoutHash(created);
  }

  passwordHashOf(userId: string): string | undefined {
    return this.users.get(userId)?.passwordHash;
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
}

export class FakePasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    return `hashed:${password}`;
  }

  async verify(hash: string, password: string): Promise<boolean> {
    return hash === `hashed:${password}`;
  }
}

function withoutHash(user: User): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleId: user.roleId,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
  };
}
