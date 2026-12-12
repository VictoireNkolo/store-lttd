import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";
import type { RoleListItem, UserListItem } from "../../ports/user-admin-queries";
import { createUserAction, sendResetLinkAction, setUserStatusAction, updateUserAction } from "../in/next/user-actions";

type UsersPanelProps = { users: UserListItem[]; roles: RoleListItem[]; currentUserId: string; canManage: boolean };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" });

export function UsersPanel({ users, roles, currentUserId, canManage }: UsersPanelProps) {
  const text = getMessages().admin.users;
  const roleOptions = roles.map((role) => ({ value: role.id, label: role.name }));

  return (
    <div className="flex flex-col gap-3">
      {canManage ? (
        <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
          <ActionForm action={createUserAction} submitLabel={text.create} resetOnSuccess>
            <TextField label={text.fields.name} name="name" required autoComplete="off" />
            <TextField label={text.fields.email} name="email" type="email" required autoComplete="off" />
            <SelectField label={text.fields.role} name="roleId" required options={roleOptions} placeholder={text.fields.chooseRole} defaultValue="" />
          </ActionForm>
        </ItemPanel>
      ) : null}

      <ul className="flex flex-col gap-3" aria-label={text.title}>
        {users.map((user) => {
          const isSelf = user.id === currentUserId;
          const disabled = user.status === "disabled";
          return (
            <li key={user.id}>
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{user.name}</span>
                    {isSelf ? <span className="text-caption text-muted">({text.you})</span> : null}
                    <span className="text-caption text-muted">{user.email}</span>
                    <StatusBadge tone="outline">{user.roleName}</StatusBadge>
                    <StatusBadge tone={disabled ? "neutral" : "success"}>{text.status[user.status]}</StatusBadge>
                  </>
                }
              >
                <p className="text-small text-muted">
                  {user.lastLoginAt ? text.lastLogin.replace("{date}", dateFormat.format(user.lastLoginAt)) : text.neverLoggedIn}
                </p>
                {canManage ? (
                  <>
                    <ActionForm action={updateUserAction} submitLabel={getMessages().admin.common.save}>
                      <input type="hidden" name="userId" value={user.id} />
                      <TextField label={text.fields.name} name="name" defaultValue={user.name} required />
                      {isSelf ? (
                        <>
                          <input type="hidden" name="roleId" value={user.roleId} />
                          <SelectField label={text.fields.role} defaultValue={user.roleId} options={roleOptions} disabled hint={text.ownRoleLocked} />
                        </>
                      ) : (
                        <SelectField label={text.fields.role} name="roleId" defaultValue={user.roleId} options={roleOptions} required />
                      )}
                    </ActionForm>
                    <div className="flex flex-wrap gap-3">
                      {!disabled ? (
                        <ActionForm action={sendResetLinkAction} submitLabel={text.sendResetLink} fieldsClassName="hidden">
                          <input type="hidden" name="userId" value={user.id} />
                        </ActionForm>
                      ) : null}
                      {!isSelf ? (
                        <ActionForm
                          action={setUserStatusAction}
                          submitLabel={disabled ? text.reactivate : text.deactivate}
                          variant={disabled ? "outline" : "danger"}
                          fieldsClassName="hidden"
                          confirm={
                            disabled
                              ? undefined
                              : {
                                  title: text.deactivate,
                                  message: text.confirmDeactivate.replace("{name}", user.name),
                                  confirmLabel: text.deactivate,
                                }
                          }
                        >
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="status" value={disabled ? "active" : "disabled"} />
                        </ActionForm>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </ItemPanel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
