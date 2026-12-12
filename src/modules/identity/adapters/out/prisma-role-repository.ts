import type { Role as PrismaRole } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { RoleCode, RolePermissions } from "../../application/permissions";
import type { Role } from "../../application/user";
import type { RoleRepository } from "../../ports/role-repository";

export class PrismaRoleRepository implements RoleRepository {
  constructor(private readonly client: TransactionClient) {}

  async findByCode(code: RoleCode): Promise<Role | null> {
    const row = await this.client.role.findUnique({ where: { code } });
    return row ? roleToDomain(row) : null;
  }

  async findById(id: string): Promise<Role | null> {
    const row = await this.client.role.findUnique({ where: { id } });
    return row ? roleToDomain(row) : null;
  }

  async list(): Promise<Role[]> {
    const rows = await this.client.role.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map(roleToDomain);
  }

  async create(role: Omit<Role, "id">): Promise<Role> {
    const row = await this.client.role.create({ data: { code: role.code, name: role.name, permissions: role.permissions } });
    return roleToDomain(row);
  }

  async updatePermissions(id: string, permissions: RolePermissions): Promise<void> {
    await this.client.role.update({ where: { id }, data: { permissions } });
  }
}

export function roleToDomain(row: PrismaRole): Role {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    permissions: row.permissions as RolePermissions,
  };
}
