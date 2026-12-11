import type { RoleCode, RolePermissions } from "./permissions";

export type Role = {
  id: string;
  code: RoleCode;
  name: string;
  permissions: RolePermissions;
};

export type UserStatus = "active" | "disabled";

export type User = {
  id: string;
  name: string;
  email: string;
  roleId: string;
  status: UserStatus;
  mustChangePassword: boolean;
};

export type NewUser = Omit<User, "id"> & { passwordHash: string; createdBy: string | null };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
