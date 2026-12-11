import type { User as PrismaUser } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { NewUser, User } from "../../application/user";
import type { UserRepository } from "../../ports/user-repository";

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly client: TransactionClient) {}

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.client.user.findUnique({ where: { email } });
    return row ? toDomain(row) : null;
  }

  async create(user: NewUser): Promise<User> {
    const row = await this.client.user.create({ data: toPrisma(user) });
    return toDomain(row);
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
