import { ActivateAccount } from "../application/activate-account";
import { CreateRole, SaveRolePermissions } from "../application/role-admin";
import { CreateUser, DeactivateUser, InviteUser, ReactivateUser, SendResetLink, UpdateUser } from "../application/user-admin";
import type { ActivationNotifier } from "../ports/activation-notifier";
import { authFixture } from "./auth-fixture";

export class RecordingActivationNotifier implements ActivationNotifier {
  readonly sent: { email: string; link: string }[] = [];

  async sendActivationLink(recipient: { email: string; name: string }, link: string): Promise<void> {
    this.sent.push({ email: recipient.email, link });
  }
}

// The roles of the fixture are the four seeded ones, with ids `role-<CODE>`.
export function userAdminFixture() {
  const base = authFixture();
  const { users, roles, sessions, oneTimeTokens, tokens, hasher, auditLog, clock, notifier } = base;
  const activationNotifier = new RecordingActivationNotifier();
  const createUser = new CreateUser({ users, roles, oneTimeTokens, tokens, hasher, auditLog, clock, activationHours: 72 });

  return {
    ...base,
    activationNotifier,
    createUser,
    inviteUser: new InviteUser({
      createUser,
      notifier: activationNotifier,
      activationUrl: (token) => `https://ltdd.test/admin/activer?token=${token}`,
    }),
    updateUser: new UpdateUser({ users, roles, auditLog }),
    deactivateUser: new DeactivateUser({ users, sessions, auditLog }),
    reactivateUser: new ReactivateUser({ users, auditLog }),
    sendResetLink: new SendResetLink({
      users,
      oneTimeTokens,
      tokens,
      notifier,
      auditLog,
      clock,
      resetMinutes: 60,
      resetUrl: (token) => `https://ltdd.test/admin/reinitialiser?token=${token}`,
    }),
    activateAccount: new ActivateAccount({ users, sessions, oneTimeTokens, tokens, hasher, auditLog, clock }),
    saveRolePermissions: new SaveRolePermissions({ roles, auditLog }),
    createRole: new CreateRole({ roles, auditLog }),

    async givenSuperAdmin(email = "sa@ltdd.cm") {
      const user = await base.givenUser({ email, role: "SUPER_ADMIN" });
      return { user, actor: { userId: user.id, roleCode: "SUPER_ADMIN" } };
    },
  };
}
