import { AccessDenied } from "./auth-errors";
import { can, type AccessLevel, type PermissionKey, type RoleCode, type RolePermissions } from "./permissions";

// The authenticated team member, as seen by every admin page and action.
export type AdminActor = {
  userId: string;
  name: string;
  email: string;
  roleCode: RoleCode;
  roleName: string;
  permissions: RolePermissions;
  mustChangePassword: boolean;
};

export function assertPermission(actor: AdminActor, key: PermissionKey, level: AccessLevel): void {
  if (!can(actor.permissions, key, level)) throw new AccessDenied();
}
