import type { PermissionKey } from "../application/permissions";

export type { PermissionKey };

// Public port of the identity module: who in the team may read a module (recipients of the admin notifications).
export interface TeamDirectory {
  // Active users whose role grants at least `read` on `permission`.
  activeUserIdsReading(permission: PermissionKey): Promise<string[]>;
}
