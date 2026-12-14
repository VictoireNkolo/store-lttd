import { describe, expect, it } from "vitest";
import { DEFAULT_ROLE_PERMISSIONS } from "./permissions";
import { REQUEST, authFixture } from "../testing/auth-fixture";

async function loggedIn() {
  const app = authFixture();
  const user = await app.givenUser({ role: "EDITOR" });
  const { sessionToken } = await app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });
  return { app, user, sessionToken };
}

describe("ResolveSession", () => {
  it("returns the actor with the permissions of the role", async () => {
    const { app, user, sessionToken } = await loggedIn();

    const actor = await app.resolveSession.execute(sessionToken);

    expect(actor).toEqual({
      userId: user.id,
      name: "Awa",
      email: "awa@ltdd.cm",
      roleCode: "EDITOR",
      roleName: "EDITOR",
      permissions: DEFAULT_ROLE_PERMISSIONS.EDITOR,
      mustChangePassword: false,
    });
  });

  it("returns nothing without a cookie or with an unknown token", async () => {
    const { app } = await loggedIn();

    expect(await app.resolveSession.execute(undefined)).toBeNull();
    expect(await app.resolveSession.execute("forged-token")).toBeNull();
  });

  it("[BO-01.4] expires after 30 minutes of inactivity and deletes the session", async () => {
    const { app, user, sessionToken } = await loggedIn();

    app.clock.advanceMinutes(30);

    expect(await app.resolveSession.execute(sessionToken)).toBeNull();
    expect(app.sessions.forUser(user.id)).toEqual([]);
  });

  it("[BO-01.4] follows the idle delay set in the settings, read at each request", async () => {
    const { app, sessionToken } = await loggedIn();
    app.idleTimeout.minutes = 120;

    app.clock.advanceMinutes(100);
    expect(await app.resolveSession.execute(sessionToken)).not.toBeNull();

    app.idleTimeout.minutes = 5;
    app.clock.advanceMinutes(5);
    expect(await app.resolveSession.execute(sessionToken)).toBeNull();
  });

  it("slides the inactivity window on each request", async () => {
    const { app, sessionToken } = await loggedIn();

    app.clock.advanceMinutes(20);
    await app.resolveSession.execute(sessionToken);
    app.clock.advanceMinutes(20);

    expect(await app.resolveSession.execute(sessionToken)).not.toBeNull();
  });

  it("expires after the absolute lifetime even when active", async () => {
    const { app, sessionToken } = await loggedIn();

    for (let elapsed = 0; elapsed < 12 * 60; elapsed += 20) {
      app.clock.advanceMinutes(20);
      await app.resolveSession.execute(sessionToken);
    }

    expect(await app.resolveSession.execute(sessionToken)).toBeNull();
  });

  it("[BO-01.5] drops every session of a disabled account", async () => {
    const { app, user, sessionToken } = await loggedIn();
    app.users.update(user.id, { status: "disabled" });

    expect(await app.resolveSession.execute(sessionToken)).toBeNull();
    expect(app.sessions.forUser(user.id)).toEqual([]);
  });

  it("logs out by deleting the session", async () => {
    const { app, user, sessionToken } = await loggedIn();

    await app.logOut.execute({ sessionToken, userId: user.id, ip: REQUEST.ip });

    expect(await app.resolveSession.execute(sessionToken)).toBeNull();
    expect(app.auditLog.actions()).toContain("auth.logout");
  });
});
