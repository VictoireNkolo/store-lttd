import { describe, expect, it } from "vitest";
import { REQUEST, authFixture } from "../testing/auth-fixture";
import { InvalidCredentials, TooManyAttempts } from "./auth-errors";

describe("LogIn", () => {
  it("opens a session stored by hash only and records the success", async () => {
    const app = authFixture();
    const user = await app.givenUser();

    const { sessionToken, mustChangePassword } = await app.logIn.execute({ email: " AWA@ltdd.cm", password: "tamtam2026x", ...REQUEST });

    expect(mustChangePassword).toBe(false);
    const [session] = app.sessions.forUser(user.id);
    expect(session?.id).toBe(app.tokens.hash(sessionToken));
    expect(session?.id).not.toBe(sessionToken);
    expect(app.auditLog.actions()).toEqual(["auth.login_succeeded"]);
    expect(app.users.stored(user.id)?.lastLoginAt).toEqual(app.clock.now());
  });

  it("[BO-01.2] answers the same generic error for an unknown e-mail and a wrong password, spending hashing time on unknown e-mails", async () => {
    const app = authFixture();
    await app.givenUser();

    const unknown = app.logIn.execute({ email: "nobody@ltdd.cm", password: "tamtam2026x", ...REQUEST });
    const wrong = app.logIn.execute({ email: "awa@ltdd.cm", password: "wrong-password1", ...REQUEST });

    await expect(unknown).rejects.toBeInstanceOf(InvalidCredentials);
    await expect(wrong).rejects.toBeInstanceOf(InvalidCredentials);
    expect(app.hasher.dummyVerifications).toBe(1);
    expect(app.auditLog.actions()).toEqual(["auth.login_failed", "auth.login_failed"]);
  });

  it("[BO-01.2] locks the account for 15 minutes after 5 consecutive failures, even with the right password", async () => {
    const app = authFixture();
    const user = await app.givenUser();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "bad-password1", ...REQUEST })).rejects.toBeInstanceOf(InvalidCredentials);
    }

    expect(app.users.stored(user.id)?.lockedUntil).toEqual(new Date("2026-12-12T09:15:00Z"));
    expect(app.auditLog.actions()).toContain("auth.account_locked");
    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST })).rejects.toBeInstanceOf(InvalidCredentials);

    app.clock.advanceMinutes(15);
    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST })).resolves.toBeDefined();
  });

  it("resets the failure counter after a successful login", async () => {
    const app = authFixture();
    const user = await app.givenUser();
    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "bad-password1", ...REQUEST })).rejects.toThrow();

    await app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });

    expect(app.users.stored(user.id)?.failedAttempts).toBe(0);
  });

  it("refuses a disabled account with the generic error", async () => {
    const app = authFixture();
    const user = await app.givenUser();
    app.users.update(user.id, { status: "disabled" });

    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST })).rejects.toBeInstanceOf(InvalidCredentials);
    expect(app.sessions.forUser(user.id)).toEqual([]);
  });

  it("limits failures per IP address, whatever the e-mail", async () => {
    const app = authFixture();
    await app.givenUser();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await expect(app.logIn.execute({ email: `x${attempt}@ltdd.cm`, password: "bad-password1", ...REQUEST })).rejects.toThrow();
    }

    await expect(app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST })).rejects.toBeInstanceOf(TooManyAttempts);
    await expect(
      app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ip: "41.202.10.2", userAgent: "vitest" }),
    ).resolves.toBeDefined();
  });

  it("tells the caller when the password must be changed", async () => {
    const app = authFixture();
    await app.givenUser({ mustChangePassword: true });

    const result = await app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });

    expect(result.mustChangePassword).toBe(true);
  });
});
