import type { Clock } from "@/shared/kernel/clock";
import type { CredentialRetention } from "../ports/credential-retention";
import { addMinutes } from "./auth-policy";

type Dependencies = {
  retention: CredentialRetention;
  clock: Clock;
  // Same inactivity delay as the session resolution: a session idle for longer is already refused.
  idleTimeoutMinutes: () => Promise<number>;
};

// Scheduled task (docs/commun/01 §7, hourly): refused sessions and spent reset links are removed from the database.
export class PurgeExpiredCredentials {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<{ sessions: number; tokens: number }> {
    const { retention, clock } = this.deps;
    const now = clock.now();
    const idleBefore = addMinutes(now, -(await this.deps.idleTimeoutMinutes()));
    const sessions = await retention.deleteExpiredSessions({ now, idleBefore });
    const tokens = await retention.deleteSpentTokens(now);
    return { sessions, tokens };
  }
}
