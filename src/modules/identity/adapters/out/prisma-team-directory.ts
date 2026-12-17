import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { can, type PermissionKey, type RolePermissions } from "../../application/permissions";
import type { TeamDirectory } from "../../ports/team-directory";

// The roles are few: their permissions (JSON) are checked by `can`, then the active users of those roles are listed.
export class PrismaTeamDirectory implements TeamDirectory {
  constructor(private readonly client: TransactionClient) {}

  async activeUserIdsReading(permission: PermissionKey): Promise<string[]> {
    const roles = await this.client.role.findMany({ select: { id: true, permissions: true } });
    const roleIds = roles.filter((role) => can((role.permissions ?? {}) as RolePermissions, permission, "read")).map((role) => role.id);
    if (roleIds.length === 0) return [];
    const users = await this.client.user.findMany({ where: { roleId: { in: roleIds }, status: "active" }, select: { id: true }, orderBy: { createdAt: "asc" } });
    return users.map((user) => user.id);
  }
}
