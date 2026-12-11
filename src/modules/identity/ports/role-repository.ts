import type { RoleCode } from "../application/permissions";
import type { Role } from "../application/user";

export interface RoleRepository {
  findByCode(code: RoleCode): Promise<Role | null>;
}
