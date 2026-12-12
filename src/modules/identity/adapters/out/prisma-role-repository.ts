import type { Role as PrismaRole } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { ROLE_CODES, type RoleCode, type RolePermissions } from "../../application/permissions";
import type { Role } from "../../application/user";
import type { RoleRepository } from "../../ports/role-repository";

export class PrismaRoleRepository implements RoleRepository {
  constructor(private readonly client: TransactionClient) {}

  async findByCode(code: RoleCode): Promise<Role | null> {
    const row = await this.client.role.findUnique({ where: { code } });
    return row ? roleToDomain(row) : null;
  }
}

export function roleToDomain(row: PrismaRole): Role {
  if (!ROLE_CODES.includes(row.code as RoleCode)) throw new Error(`Unknown role code in database: ${row.code}`);
  return {
    id: row.id,
    code: row.code as RoleCode,
    name: row.name,
    permissions: row.permissions as RolePermissions,
  };
}
