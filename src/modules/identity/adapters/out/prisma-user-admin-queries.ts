import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { RolePermissions } from "../../application/permissions";
import type { RoleListItem, UserAdminQueries, UserListItem } from "../../ports/user-admin-queries";

export class PrismaUserAdminQueries implements UserAdminQueries {
  constructor(private readonly client: TransactionClient) {}

  async listUsers(): Promise<UserListItem[]> {
    const rows = await this.client.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        lastLoginAt: true,
        role: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ status: "asc" }, { name: "asc" }],
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      status: row.status,
      lastLoginAt: row.lastLoginAt,
      roleId: row.role.id,
      roleCode: row.role.code,
      roleName: row.role.name,
    }));
  }

  async listRoles(): Promise<RoleListItem[]> {
    const rows = await this.client.role.findMany({
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { users: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      permissions: row.permissions as RolePermissions,
      userCount: row._count.users,
    }));
  }
}
