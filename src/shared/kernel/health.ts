export type HealthReport = { status: "ok" | "degraded"; checks: Record<string, "up" | "down"> };

export type HealthProbe = () => Promise<unknown>;

const DEFAULT_TIMEOUT_MS = 3_000;

async function runWithin(probe: HealthProbe, timeoutMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("probe timed out")), timeoutMs);
  });
  try {
    await Promise.race([probe(), timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// Availability probe (docs/commun/05 §7): each dependency answers "up" or "down", nothing else. The report never
// carries a version, a path, a host name or an error message.
export async function checkHealth(probes: Record<string, HealthProbe>, timeoutMs: number = DEFAULT_TIMEOUT_MS): Promise<HealthReport> {
  const entries = await Promise.all(Object.entries(probes).map(async ([name, probe]) => [name, (await runWithin(probe, timeoutMs)) ? "up" : "down"] as const));
  const checks = Object.fromEntries(entries) as HealthReport["checks"];
  return { status: Object.values(checks).every((state) => state === "up") ? "ok" : "degraded", checks };
}
