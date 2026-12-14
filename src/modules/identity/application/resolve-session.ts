import type { Clock } from "@/shared/kernel/clock";
import type { SecretTokens } from "../ports/secret-tokens";
import type { SessionRepository } from "../ports/session-repository";
import type { UserRepository } from "../ports/user-repository";
import type { AdminActor } from "./admin-actor";
import { addMinutes } from "./auth-policy";

type Dependencies = {
  users: UserRepository;
  sessions: SessionRepository;
  tokens: SecretTokens;
  clock: Clock;
  // Inactivity delay in minutes, read at each request so that a change in the settings applies at once.
  idleTimeoutMinutes: () => Promise<number>;
};

const TOUCH_INTERVAL_MS = 60_000;

export class ResolveSession {
  constructor(private readonly deps: Dependencies) {}

  async execute(sessionToken: string | undefined): Promise<AdminActor | null> {
    if (!sessionToken) return null;

    const { sessions, users, tokens, clock } = this.deps;
    const now = clock.now();
    const id = tokens.hash(sessionToken);
    const session = await sessions.findById(id);
    if (!session) return null;

    const idleLimit = addMinutes(session.lastActivityAt, await this.deps.idleTimeoutMinutes());
    if (now >= session.expiresAt || now >= idleLimit) {
      await sessions.delete(id);
      return null;
    }

    const user = await users.findWithRoleById(session.userId);
    if (!user || user.status !== "active") {
      await sessions.deleteAllForUser(session.userId);
      return null;
    }

    if (now.getTime() - session.lastActivityAt.getTime() >= TOUCH_INTERVAL_MS) await sessions.touch(id, now);

    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      roleCode: user.role.code,
      roleName: user.role.name,
      permissions: user.role.permissions,
      mustChangePassword: user.mustChangePassword,
    };
  }
}
