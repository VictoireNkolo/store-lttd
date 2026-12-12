import type { User as PrismaUser, Role as PrismaRole } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { SUPER_ADMIN_CODE } from "../../application/permissions";
import type { NewUser, User, UserCredentials, UserStatus, UserWithRole } from "../../application/user";
import type { UserRepository } from "../../ports/user-repository";
import { roleToDomain } from "./prisma-role-repository";

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly client: TransactionClient) {}

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.client.user.findUnique({ where: { email } });
    return row ? toDomain(row) : null;
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const row = await this.client.user.findUnique({ where: { email } });
    if (!row) return null;
    return { user: toDomain(row), passwordHash: row.passwordHash, failedAttempts: row.failedAttempts, lockedUntil: row.lockedUntil };
  }

  async findWithRoleById(userId: string): Promise<UserWithRole | null> {
    const row = await this.client.user.findUnique({ where: { id: userId }, include: { role: true } });
    return row ? withRoleToDomain(row) : null;
  }

  async create(user: NewUser): Promise<User> {
    const row = await this.client.user.create({ data: toPrisma(user) });
    return toDomain(row);
  }

  async recordFailedAttempt(userId: string, failedAttempts: number, lockedUntil: Date | null): Promise<void> {
    await this.client.user.update({ where: { id: userId }, data: { failedAttempts, lockedUntil } });
  }

  async recordSuccessfulLogin(userId: string, at: Date): Promise<void> {
    await this.client.user.update({ where: { id: userId }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: at } });
  }

  async updatePassword(userId: string, passwordHash: string, updatedBy: string | null): Promise<void> {
    await this.client.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false, failedAttempts: 0, lockedUntil: null, updatedBy },
    });
  }

  async updateProfile(userId: string, profile: { name: string; roleId: string }, updatedBy: string): Promise<void> {
    await this.client.user.update({ where: { id: userId }, data: { name: profile.name, roleId: profile.roleId, updatedBy } });
  }

  async setStatus(userId: string, status: UserStatus, updatedBy: string): Promise<void> {
    await this.client.user.update({ where: { id: userId }, data: { status, updatedBy } });
  }

  async lockActiveSuperAdminIds(): Promise<string[]> {
    const rows = await this.client.$queryRaw<{ id: string }[]>`
      SELECT u."id" FROM "User" u
      JOIN "Role" r ON r."id" = u."roleId"
      WHERE r."code" = ${SUPER_ADMIN_CODE} AND u."status" = 'active'
      FOR UPDATE OF u`;
    return rows.map((row) => row.id);
  }
}

function toDomain(row: PrismaUser): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    roleId: row.roleId,
    status: row.status,
    mustChangePassword: row.mustChangePassword,
  };
}

function withRoleToDomain(row: PrismaUser & { role: PrismaRole }): UserWithRole {
  return { ...toDomain(row), role: roleToDomain(row.role) };
}

function toPrisma(user: NewUser) {
  return {
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    roleId: user.roleId,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    createdBy: user.createdBy,
  };
}
