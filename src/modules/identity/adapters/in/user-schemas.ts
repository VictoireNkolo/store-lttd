import { z } from "zod";
import { PERMISSION_KEYS, type RolePermissions } from "../../application/permissions";

const name = z.string().trim().min(1).max(120);

export const createUserSchema = z.object({
  name,
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  roleId: z.string().min(1),
});

export const updateUserSchema = z.object({ userId: z.string().min(1), name, roleId: z.string().min(1) });

export const userIdSchema = z.object({ userId: z.string().min(1) });

export const userStatusSchema = z.object({ userId: z.string().min(1), status: z.enum(["active", "disabled"]) });

export const createRoleSchema = z.object({ name: z.string().trim().min(1).max(80) });

export const roleIdSchema = z.object({ roleId: z.string().min(1) });

// Matrix form: one `permission.<key>` select per module, valued "", "read" or "manage".
export function parsePermissionsForm(formData: FormData): RolePermissions {
  const permissions: RolePermissions = {};
  for (const key of PERMISSION_KEYS) {
    const level = formData.get(`permission.${key}`);
    if (level === "read" || level === "manage") permissions[key] = level;
  }
  return permissions;
}
