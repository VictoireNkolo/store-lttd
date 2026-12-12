import type { RolePermissions } from "../application/permissions";
import type { UserStatus } from "../application/user";

export type UserListItem = {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  lastLoginAt: Date | null;
  roleId: string;
  roleCode: string;
  roleName: string;
};

export type RoleListItem = {
  id: string;
  code: string;
  name: string;
  permissions: RolePermissions;
  userCount: number;
};

// Read side of the "Utilisateurs et rôles" screen (docs/back-office/10 §2). Never exposes credentials.
export interface UserAdminQueries {
  listUsers(): Promise<UserListItem[]>;
  listRoles(): Promise<RoleListItem[]>;
}
