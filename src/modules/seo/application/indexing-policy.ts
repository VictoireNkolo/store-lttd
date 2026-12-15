// Search engines may index the site only if the setting "Autoriser l'indexation" is on (Settings > SEO) AND the
// environment does not forbid it. FORCE_NOINDEX=true is for the pre-production site: a database restored from
// production would otherwise bring the stored "allow" value with it and the test site would be indexed.
export function isIndexingForcedOff(env: Record<string, string | undefined>): boolean {
  return ["true", "1", "yes"].includes(env.FORCE_NOINDEX?.trim().toLowerCase() ?? "");
}

export function effectiveIndexing(storedAllowIndexing: boolean, env: Record<string, string | undefined>): boolean {
  return storedAllowIndexing && !isIndexingForcedOff(env);
}
