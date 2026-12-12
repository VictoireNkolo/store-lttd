import { identity, settings } from "@/composition-root";
import { logger } from "@/shared/logging/logger";

// BO-10.2: with the maintenance mode on, visitors get the maintenance page (503) and a logged-in team
// member still sees the site. Never throws: if the database fails, the site stays reachable.
export async function mustServeMaintenance(sessionToken: string | undefined): Promise<boolean> {
  try {
    const { active } = await settings.reader.get("maintenance");
    if (!active) return false;
    return (await identity.resolveSession.execute(sessionToken)) === null;
  } catch (error) {
    logger.error({ err: error }, "maintenance gate failed: serving the site");
    return false;
  }
}
