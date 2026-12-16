"use server";

import { adminTrash } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { restoreTrashedItem, type RestoreResult } from "@/shared/trash/adapters/in/next/restore-trashed-item";

// The right to manage the module of the item is checked on the server, whatever the screen showed.
export async function restoreTrashedItemAction(kind: string, id: string): Promise<RestoreResult> {
  return restoreTrashedItem({ registry: adminTrash, authorize: (permission) => requireAdminPermission(permission, "manage") }, kind, id);
}
