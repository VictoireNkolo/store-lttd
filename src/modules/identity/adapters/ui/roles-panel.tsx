import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/status-badge";
import { inputClasses, TextField } from "@/shared/ui/text-field";
import { PERMISSION_KEYS, SUPER_ADMIN_CODE, type RolePermissions } from "../../application/permissions";
import type { RoleListItem } from "../../ports/user-admin-queries";
import { createRoleAction, saveRolePermissionsAction } from "../in/next/user-actions";

function PermissionMatrix({ roleName, permissions, locked }: { roleName: string; permissions: RolePermissions; locked: boolean }) {
  const text = getMessages().admin.users;

  return (
    <table className="w-full text-left text-small md:col-span-2">
      <caption className="sr-only">{text.roles.matrixLabel.replace("{name}", roleName)}</caption>
      <thead>
        <tr className="border-b border-border text-muted">
          <th scope="col" className="py-2 pr-3 font-heading text-caption font-bold uppercase tracking-widest">
            {text.roles.module}
          </th>
          <th scope="col" className="py-2 font-heading text-caption font-bold uppercase tracking-widest">
            {text.roles.access}
          </th>
        </tr>
      </thead>
      <tbody>
        {PERMISSION_KEYS.map((key) => {
          const label = text.permissions[key];
          return (
            <tr key={key} className="border-b border-border">
              <th scope="row" className="py-2 pr-3 font-normal">
                {label}
              </th>
              <td className="py-2">
                <select
                  name={locked ? undefined : `permission.${key}`}
                  aria-label={`${label} : ${roleName}`}
                  defaultValue={permissions[key] ?? ""}
                  disabled={locked}
                  className={inputClasses}
                >
                  <option value="">{text.roles.level.none}</option>
                  <option value="read">{text.roles.level.read}</option>
                  <option value="manage">{text.roles.level.manage}</option>
                </select>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

type RolesPanelProps = { roles: RoleListItem[]; selectedRoleId: string | null; canManage: boolean };

// The matrix of one role at a time (`?role=`): 24 selects per role would make the page grow with the roles.
export function RolesPanel({ roles, selectedRoleId, canManage }: RolesPanelProps) {
  const text = getMessages().admin.users;

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-prose text-small text-muted">{text.roles.intro}</p>

      {canManage ? (
        <ItemPanel summary={<span className="font-semibold">{text.roles.add}</span>}>
          <ActionForm action={createRoleAction} submitLabel={text.roles.createRole} resetOnSuccess>
            <TextField label={text.roles.name} name="name" required maxLength={80} autoComplete="off" className="md:col-span-2" />
            <PermissionMatrix roleName={text.roles.add} permissions={{}} locked={false} />
          </ActionForm>
        </ItemPanel>
      ) : null}

      <ul className="flex flex-col gap-3" aria-label={text.tabs.roles}>
        {roles.map((role) => {
          const locked = role.code === SUPER_ADMIN_CODE;
          const selected = role.id === selectedRoleId;
          return (
            <li key={role.id} className="rounded-m border border-border bg-surface">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="font-semibold">{role.name}</span>
                <StatusBadge tone="outline">{text.roles.usersCount.replace("{count}", String(role.userCount))}</StatusBadge>
                {locked ? <StatusBadge tone="neutral">{text.roles.locked}</StatusBadge> : null}
                <Link
                  href={selected ? "/admin/utilisateurs?onglet=roles" : `/admin/utilisateurs?onglet=roles&role=${encodeURIComponent(role.id)}`}
                  aria-expanded={selected}
                  className={buttonClasses("ghost", "sm", "ml-auto")}
                >
                  {selected ? text.roles.closeRights : canManage && !locked ? text.roles.editRights : text.roles.viewRights}
                  <span className="sr-only"> : {role.name}</span>
                </Link>
              </div>
              {selected ? (
                <div className="flex flex-col gap-4 border-t border-border p-4">
                  {locked ? <p className="text-small text-muted">{text.roles.lockedNote}</p> : null}
                  {canManage && !locked ? (
                    <ActionForm action={saveRolePermissionsAction} submitLabel={text.roles.saveRole}>
                      <input type="hidden" name="roleId" value={role.id} />
                      <PermissionMatrix roleName={role.name} permissions={role.permissions} locked={false} />
                    </ActionForm>
                  ) : (
                    <PermissionMatrix roleName={role.name} permissions={role.permissions} locked />
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
