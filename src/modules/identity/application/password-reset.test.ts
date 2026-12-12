import { describe, expect, it } from "vitest";
import { REQUEST, authFixture } from "../testing/auth-fixture";
import { InvalidCredentials, InvalidResetToken } from "./auth-errors";
import { WeakPassword } from "./password-policy";

function tokenFrom(link: string | undefined): string {
  return new URL(link ?? "").searchParams.get("token") ?? "";
}

describe("RequestPasswordReset", () => {
  it("sends a one-hour link and stores only the hash of its token", async () => {
    const app = authFixture();
    await app.givenUser();

    await app.requestPasswordReset.execute({ email: "AWA@ltdd.cm", ip: REQUEST.ip });

    const [sent] = app.notifier.sent;
    expect(sent?.email).toBe("awa@ltdd.cm");
    const token = tokenFrom(sent?.link);
    expect(app.oneTimeTokens.tokens).toEqual([
      expect.objectContaining({ purpose: "passwordReset", tokenHash: app.tokens.hash(token), expiresAt: new Date("2026-12-12T10:00:00Z") }),
    ]);
  });

  it("does nothing visible for an unknown or disabled account", async () => {
    const app = authFixture();
    const user = await app.givenUser();
    app.users.update(user.id, { status: "disabled" });

    await expect(app.requestPasswordReset.execute({ email: "awa@ltdd.cm", ip: null })).resolves.toBeUndefined();
    await expect(app.requestPasswordReset.execute({ email: "nobody@ltdd.cm", ip: null })).resolves.toBeUndefined();
    expect(app.notifier.sent).toEqual([]);
  });
});

describe("ResetPassword", () => {
  async function withResetLink() {
    const app = authFixture();
    const user = await app.givenUser();
    await app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });
    await app.requestPasswordReset.execute({ email: "awa@ltdd.cm", ip: null });
    return { app, user, token: tokenFrom(app.notifier.sent[0]?.link) };
  }

  it("[BO-01.3] changes the password once, then the link no longer works", async () => {
    const { app, token } = await withResetLink();

    await app.resetPassword.execute({ token, newPassword: "nouveau2026pass", ip: null });

    await expect(app.resetPassword.execute({ token, newPassword: "encore2026pass", ip: null })).rejects.toBeInstanceOf(InvalidResetToken);
    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST })).rejects.toBeInstanceOf(InvalidCredentials);
    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "nouveau2026pass", ...REQUEST })).resolves.toBeDefined();
  });

  it("[BO-01.3] refuses the link after one hour", async () => {
    const { app, token } = await withResetLink();

    app.clock.advanceMinutes(60);

    await expect(app.resetPassword.execute({ token, newPassword: "nouveau2026pass", ip: null })).rejects.toBeInstanceOf(InvalidResetToken);
  });

  it("closes every open session and unlocks the account", async () => {
    const { app, user, token } = await withResetLink();
    app.users.update(user.id, { lockedUntil: new Date("2026-12-12T09:10:00Z"), failedAttempts: 3 });

    await app.resetPassword.execute({ token, newPassword: "nouveau2026pass", ip: null });

    expect(app.sessions.forUser(user.id)).toEqual([]);
    expect(app.users.stored(user.id)).toMatchObject({ lockedUntil: null, failedAttempts: 0 });
  });

  it("refuses a weak new password without consuming the link", async () => {
    const { app, token } = await withResetLink();

    await expect(app.resetPassword.execute({ token, newPassword: "court", ip: null })).rejects.toBeInstanceOf(WeakPassword);
    await expect(app.resetPassword.execute({ token, newPassword: "nouveau2026pass", ip: null })).resolves.toBeUndefined();
  });
});
