import { describe, expect, it } from "vitest";
import { REQUEST, authFixture } from "../testing/auth-fixture";
import { SamePassword, WrongCurrentPassword } from "./auth-errors";

async function firstLogin() {
  const app = authFixture();
  const user = await app.givenUser({ role: "SUPER_ADMIN", mustChangePassword: true });
  const { sessionToken } = await app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });
  const actor = await app.resolveSession.execute(sessionToken);
  if (!actor) throw new Error("session expected");
  return { app, user, actor, sessionToken };
}

describe("ChangeOwnPassword", () => {
  it("clears the forced change and keeps only the current session", async () => {
    const { app, user, actor, sessionToken } = await firstLogin();
    const { sessionToken: otherDevice } = await app.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });

    await app.changeOwnPassword.execute({ actor, sessionToken, currentPassword: "tamtam2026x", newPassword: "nouveau2026pass", ip: null });

    expect((await app.resolveSession.execute(sessionToken))?.mustChangePassword).toBe(false);
    expect(await app.resolveSession.execute(otherDevice)).toBeNull();
    expect(app.users.stored(user.id)?.passwordHash).toBe("hashed:nouveau2026pass");
  });

  it("requires the current password", async () => {
    const { app, actor, sessionToken } = await firstLogin();

    await expect(
      app.changeOwnPassword.execute({ actor, sessionToken, currentPassword: "wrong-pass1", newPassword: "nouveau2026pass", ip: null }),
    ).rejects.toBeInstanceOf(WrongCurrentPassword);
  });

  it("refuses to keep the same password", async () => {
    const { app, actor, sessionToken } = await firstLogin();

    await expect(
      app.changeOwnPassword.execute({ actor, sessionToken, currentPassword: "tamtam2026x", newPassword: "tamtam2026x", ip: null }),
    ).rejects.toBeInstanceOf(SamePassword);
  });
});
