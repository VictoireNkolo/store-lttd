import { describe, expect, it } from "vitest";
import { userAdminFixture } from "../testing/user-admin-fixture";
import { EmailAlreadyUsed } from "./create-super-admin";
import { InvalidCredentials, InvalidResetToken } from "./auth-errors";
import { InviteUser } from "./user-admin";
import { WeakPassword } from "./password-policy";
import {
  CannotChangeOwnRole,
  CannotDisableSelf,
  LastSuperAdmin,
  RoleNotFound,
  SuperAdminOnly,
  UserDisabled,
  UserNotFound,
} from "./user-admin-errors";

async function scene() {
  const fx = userAdminFixture();
  const sa = await fx.givenSuperAdmin("sa@ltdd.cm");
  const otherSa = await fx.givenSuperAdmin("sa2@ltdd.cm");
  const shopAdmin = await fx.givenUser({ email: "ab@ltdd.cm", role: "SHOP_ADMIN" });
  return { fx, sa, otherSa, shopAdmin };
}

const NEW_USER = { name: "Mireille", email: "Mireille@LTDD.cm", roleId: "role-EDITOR", ip: "41.202.10.1" };

describe("creating a user with an activation link (BO-10 §2)", () => {
  it("creates an active user, stores only the hash of a 72 h activation token and e-mails the link", async () => {
    const { fx, sa } = await scene();

    const { userId } = await fx.inviteUser.execute({ actor: sa.actor, ...NEW_USER });

    const created = await fx.users.findWithRoleById(userId);
    expect(created).toMatchObject({ email: "mireille@ltdd.cm", name: "Mireille", status: "active", role: { code: "EDITOR" } });
    expect(fx.oneTimeTokens.tokens).toHaveLength(1);
    expect(fx.oneTimeTokens.tokens[0]).toMatchObject({ userId, purpose: "activation" });
    expect(fx.oneTimeTokens.tokens[0]?.expiresAt).toEqual(new Date("2026-12-15T09:00:00Z"));
    expect(fx.activationNotifier.sent).toEqual([{ email: "mireille@ltdd.cm", link: "https://ltdd.test/admin/activer?token=token-1" }]);
    expect(fx.oneTimeTokens.tokens[0]?.tokenHash).toBe("sha256:token-1");
  });

  it("cannot be used to log in before the activation", async () => {
    const { fx, sa } = await scene();
    await fx.inviteUser.execute({ actor: sa.actor, ...NEW_USER });

    await expect(
      fx.logIn.execute({ email: "mireille@ltdd.cm", password: "tamtam2026x", ip: "1.1.1.1", userAgent: "t" }),
    ).rejects.toBeInstanceOf(InvalidCredentials);
  });

  it("records who created the user, without any secret", async () => {
    const { fx, sa } = await scene();

    const { userId } = await fx.inviteUser.execute({ actor: sa.actor, ...NEW_USER });

    expect(fx.auditLog.entries.at(-1)).toMatchObject({
      userId: sa.user.id,
      action: "users.created",
      module: "users",
      entityType: "User",
      entityId: userId,
      after: { name: "Mireille", email: "mireille@ltdd.cm", role: "EDITOR" },
    });
    expect(JSON.stringify(fx.auditLog.entries)).not.toContain("hashed:");
  });

  it("keeps the user and reports the failure when the e-mail cannot be sent", async () => {
    const { fx, sa } = await scene();
    const failing = new InviteUser({
      createUser: fx.createUser,
      notifier: { sendActivationLink: () => Promise.reject(new Error("SMTP down")) },
      activationUrl: (token) => token,
    });

    const result = await failing.execute({ actor: sa.actor, ...NEW_USER });

    expect(result.deliveryFailure).toBeInstanceOf(Error);
    expect(await fx.users.findByEmail("mireille@ltdd.cm")).not.toBeNull();
  });

  it("refuses an e-mail that already belongs to a user", async () => {
    const { fx, sa } = await scene();

    await expect(fx.inviteUser.execute({ actor: sa.actor, ...NEW_USER, email: "AB@ltdd.cm" })).rejects.toBeInstanceOf(EmailAlreadyUsed);
  });

  it("refuses an unknown role", async () => {
    const { fx, sa } = await scene();

    await expect(fx.inviteUser.execute({ actor: sa.actor, ...NEW_USER, roleId: "role-nope" })).rejects.toBeInstanceOf(RoleNotFound);
  });

  it("is reserved to the Super administrator", async () => {
    const { fx, shopAdmin } = await scene();

    await expect(
      fx.inviteUser.execute({ actor: { userId: shopAdmin.id, roleCode: "SHOP_ADMIN" }, ...NEW_USER }),
    ).rejects.toBeInstanceOf(SuperAdminOnly);
    expect(fx.activationNotifier.sent).toHaveLength(0);
  });
});

describe("activating an account", () => {
  async function invited() {
    const context = await scene();
    const { userId } = await context.fx.inviteUser.execute({ actor: context.sa.actor, ...NEW_USER });
    return { ...context, userId };
  }

  it("sets the password, uses the link up and lets the user log in", async () => {
    const { fx, userId } = await invited();

    await fx.activateAccount.execute({ token: "token-1", newPassword: "tamtam2026x", ip: "41.202.10.1" });

    expect(fx.users.passwordHashOf(userId)).toBe("hashed:tamtam2026x");
    expect(fx.oneTimeTokens.tokens[0]?.usedAt).toEqual(new Date("2026-12-12T09:00:00Z"));
    expect(fx.auditLog.actions()).toContain("auth.account_activated");
    await expect(fx.logIn.execute({ email: "mireille@ltdd.cm", password: "tamtam2026x", ip: "1.1.1.1", userAgent: "t" })).resolves.toBeDefined();
  });

  it("works only once", async () => {
    const { fx } = await invited();
    await fx.activateAccount.execute({ token: "token-1", newPassword: "tamtam2026x", ip: null });

    await expect(fx.activateAccount.execute({ token: "token-1", newPassword: "autremot2026y", ip: null })).rejects.toBeInstanceOf(InvalidResetToken);
  });

  it("expires after 72 hours", async () => {
    const { fx } = await invited();
    fx.clock.advanceMinutes(72 * 60 + 1);

    await expect(fx.activateAccount.execute({ token: "token-1", newPassword: "tamtam2026x", ip: null })).rejects.toBeInstanceOf(InvalidResetToken);
  });

  it("refuses a password reset token", async () => {
    const { fx, shopAdmin, sa } = await invited();
    await fx.sendResetLink.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null });

    await expect(fx.activateAccount.execute({ token: "token-3", newPassword: "tamtam2026x", ip: null })).rejects.toBeInstanceOf(InvalidResetToken);
  });

  it("applies the password rule", async () => {
    const { fx } = await invited();

    await expect(fx.activateAccount.execute({ token: "token-1", newPassword: "short", ip: null })).rejects.toBeInstanceOf(WeakPassword);
  });

  it("refuses to activate a deactivated account", async () => {
    const { fx, sa, userId } = await invited();
    await fx.deactivateUser.execute({ actor: sa.actor, userId, ip: null });

    await expect(fx.activateAccount.execute({ token: "token-1", newPassword: "tamtam2026x", ip: null })).rejects.toBeInstanceOf(InvalidResetToken);
  });
});

describe("[BO-10.3] roles of users", () => {
  it("a user cannot change their own role", async () => {
    const { fx, sa } = await scene();

    await expect(
      fx.updateUser.execute({ actor: sa.actor, userId: sa.user.id, name: "Sa", roleId: "role-SHOP_ADMIN", ip: null }),
    ).rejects.toBeInstanceOf(CannotChangeOwnRole);
    expect((await fx.users.findWithRoleById(sa.user.id))?.role.code).toBe("SUPER_ADMIN");
  });

  it("a user can still rename themselves", async () => {
    const { fx, sa } = await scene();

    await fx.updateUser.execute({ actor: sa.actor, userId: sa.user.id, name: "Victoire", roleId: "role-SUPER_ADMIN", ip: null });

    expect((await fx.users.findWithRoleById(sa.user.id))?.name).toBe("Victoire");
  });

  it("changes the role of another user and records the values before and after", async () => {
    const { fx, sa, shopAdmin } = await scene();

    await fx.updateUser.execute({ actor: sa.actor, userId: shopAdmin.id, name: "Awa", roleId: "role-ORDER_MANAGER", ip: "41.202.10.1" });

    expect((await fx.users.findWithRoleById(shopAdmin.id))?.role.code).toBe("ORDER_MANAGER");
    expect(fx.auditLog.entries.at(-1)).toMatchObject({
      userId: sa.user.id,
      action: "users.updated",
      entityId: shopAdmin.id,
      before: { name: "Awa", role: "SHOP_ADMIN" },
      after: { name: "Awa", role: "ORDER_MANAGER" },
    });
  });

  it("demotes another Super administrator while another one remains", async () => {
    const { fx, sa, otherSa } = await scene();

    await fx.updateUser.execute({ actor: sa.actor, userId: otherSa.user.id, name: "Sa2", roleId: "role-EDITOR", ip: null });

    expect((await fx.users.findWithRoleById(otherSa.user.id))?.role.code).toBe("EDITOR");
  });

  it("the last active Super administrator cannot be demoted", async () => {
    const { fx, sa, otherSa } = await scene();
    // The acting administrator was deactivated meanwhile: the target is now the only active one.
    await fx.users.setStatus(sa.user.id, "disabled", "system");

    await expect(
      fx.updateUser.execute({ actor: sa.actor, userId: otherSa.user.id, name: "Sa2", roleId: "role-EDITOR", ip: null }),
    ).rejects.toBeInstanceOf(LastSuperAdmin);
    expect((await fx.users.findWithRoleById(otherSa.user.id))?.role.code).toBe("SUPER_ADMIN");
  });

  it("refuses an unknown user", async () => {
    const { fx, sa } = await scene();

    await expect(fx.updateUser.execute({ actor: sa.actor, userId: "ghost", name: "x", roleId: "role-EDITOR", ip: null })).rejects.toBeInstanceOf(UserNotFound);
  });

  it("is reserved to the Super administrator", async () => {
    const { fx, shopAdmin } = await scene();

    await expect(
      fx.updateUser.execute({ actor: { userId: shopAdmin.id, roleCode: "SHOP_ADMIN" }, userId: shopAdmin.id, name: "Awa", roleId: "role-SUPER_ADMIN", ip: null }),
    ).rejects.toBeInstanceOf(SuperAdminOnly);
  });
});

describe("deactivating and reactivating a user", () => {
  it("[BO-01.5] closes every session of the deactivated user at once", async () => {
    const { fx, sa, shopAdmin } = await scene();
    const session = await fx.logIn.execute({ email: "ab@ltdd.cm", password: "tamtam2026x", ip: "1.1.1.1", userAgent: "t" });
    expect(fx.sessions.forUser(shopAdmin.id)).toHaveLength(1);

    await fx.deactivateUser.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null });

    expect(fx.sessions.forUser(shopAdmin.id)).toHaveLength(0);
    expect(await fx.resolveSession.execute(session.sessionToken)).toBeNull();
    expect(fx.auditLog.entries.at(-1)).toMatchObject({ action: "users.deactivated", entityId: shopAdmin.id, userId: sa.user.id });
  });

  it("[BO-10.3] a user cannot deactivate themselves", async () => {
    const { fx, sa } = await scene();

    await expect(fx.deactivateUser.execute({ actor: sa.actor, userId: sa.user.id, ip: null })).rejects.toBeInstanceOf(CannotDisableSelf);
  });

  it("[BO-10.3] the last active Super administrator cannot be deactivated", async () => {
    const { fx, sa, otherSa } = await scene();
    await fx.users.setStatus(sa.user.id, "disabled", "system");

    await expect(fx.deactivateUser.execute({ actor: sa.actor, userId: otherSa.user.id, ip: null })).rejects.toBeInstanceOf(LastSuperAdmin);
    expect((await fx.users.findWithRoleById(otherSa.user.id))?.status).toBe("active");
  });

  it("reactivates a deactivated user", async () => {
    const { fx, sa, shopAdmin } = await scene();
    await fx.deactivateUser.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null });

    await fx.reactivateUser.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null });

    expect((await fx.users.findWithRoleById(shopAdmin.id))?.status).toBe("active");
    expect(fx.auditLog.entries.at(-1)).toMatchObject({ action: "users.reactivated", entityId: shopAdmin.id });
  });

  it("is reserved to the Super administrator", async () => {
    const { fx, shopAdmin, otherSa } = await scene();

    await expect(
      fx.deactivateUser.execute({ actor: { userId: shopAdmin.id, roleCode: "SHOP_ADMIN" }, userId: otherSa.user.id, ip: null }),
    ).rejects.toBeInstanceOf(SuperAdminOnly);
  });
});

describe("sending a password reset link", () => {
  it("e-mails a one-hour link, records it, and does not touch the password", async () => {
    const { fx, sa, shopAdmin } = await scene();
    const before = fx.users.passwordHashOf(shopAdmin.id);

    await fx.sendResetLink.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null });

    expect(fx.notifier.sent).toEqual([{ email: "ab@ltdd.cm", link: "https://ltdd.test/admin/reinitialiser?token=token-1" }]);
    expect(fx.oneTimeTokens.tokens[0]).toMatchObject({ purpose: "passwordReset", expiresAt: new Date("2026-12-12T10:00:00Z") });
    expect(fx.users.passwordHashOf(shopAdmin.id)).toBe(before);
    expect(fx.auditLog.entries.at(-1)).toMatchObject({ action: "users.reset_link_sent", entityId: shopAdmin.id, userId: sa.user.id });
  });

  it("is refused for a deactivated user", async () => {
    const { fx, sa, shopAdmin } = await scene();
    await fx.deactivateUser.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null });

    await expect(fx.sendResetLink.execute({ actor: sa.actor, userId: shopAdmin.id, ip: null })).rejects.toBeInstanceOf(UserDisabled);
    expect(fx.notifier.sent).toHaveLength(0);
  });

  it("is reserved to the Super administrator", async () => {
    const { fx, shopAdmin } = await scene();

    await expect(
      fx.sendResetLink.execute({ actor: { userId: shopAdmin.id, roleCode: "SHOP_ADMIN" }, userId: shopAdmin.id, ip: null }),
    ).rejects.toBeInstanceOf(SuperAdminOnly);
  });
});
