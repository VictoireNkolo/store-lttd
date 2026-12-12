import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { slugify } from "@/shared/kernel/slug";
import type { RoleRepository } from "../ports/role-repository";
import { PERMISSION_KEYS, SUPER_ADMIN_CODE, type RolePermissions } from "./permissions";
import { InvalidRoleName, RoleLocked, RoleNameTaken, RoleNotFound } from "./user-admin-errors";
import { assertSuperAdmin, USERS_AUDIT_MODULE, type UserAdminActor } from "./user-admin";

const MAX_ROLE_NAME_LENGTH = 80;

// Keeps only known modules with a real level: the stored JSON never contains noise (BO-02 §2).
export function normalizePermissions(raw: Record<string, unknown>): RolePermissions {
  const permissions: RolePermissions = {};
  for (const key of PERMISSION_KEYS) {
    const level = raw[key];
    if (level === "read" || level === "manage") permissions[key] = level;
  }
  return permissions;
}

type Dependencies = { roles: RoleRepository; auditLog: AuditLog };
type Reasoned = { ip: string | null };

export class SaveRolePermissions {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: Reasoned & { actor: UserAdminActor; roleId: string; permissions: RolePermissions }): Promise<void> {
    assertSuperAdmin(input.actor);
    const role = await this.deps.roles.findById(input.roleId);
    if (!role) throw new RoleNotFound();
    if (role.code === SUPER_ADMIN_CODE) throw new RoleLocked();

    const permissions = normalizePermissions(input.permissions);
    await this.deps.roles.updatePermissions(role.id, permissions);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "roles.permissions_updated",
      module: USERS_AUDIT_MODULE,
      entityType: "Role",
      entityId: role.id,
      before: { ...role.permissions },
      after: { ...permissions },
      ip: input.ip ?? undefined,
    });
  }
}

export class CreateRole {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: Reasoned & { actor: UserAdminActor; name: string; permissions: RolePermissions }): Promise<{ roleId: string }> {
    assertSuperAdmin(input.actor);
    const name = input.name.trim();
    const code = slugify(name).replace(/-/g, "_").toUpperCase();
    if (name.length > MAX_ROLE_NAME_LENGTH || code === "") throw new InvalidRoleName();
    if (await this.deps.roles.findByCode(code)) throw new RoleNameTaken();

    const permissions = normalizePermissions(input.permissions);
    const role = await this.deps.roles.create({ code, name, permissions });
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "roles.created",
      module: USERS_AUDIT_MODULE,
      entityType: "Role",
      entityId: role.id,
      after: { name, code, permissions: { ...permissions } },
      ip: input.ip ?? undefined,
    });
    return { roleId: role.id };
  }
}
