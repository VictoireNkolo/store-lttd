import type { RoleCode, RolePermissions } from "../application/permissions";
import type { Role } from "../application/user";

export interface RoleRepository {
  findByCode(code: RoleCode): Promise<Role | null>;
  findById(id: string): Promise<Role | null>;
  list(): Promise<Role[]>;
  create(role: Omit<Role, "id">): Promise<Role>;
  updatePermissions(id: string, permissions: RolePermissions): Promise<void>;
}
