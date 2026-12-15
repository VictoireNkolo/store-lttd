// Housekeeping of the credentials that can no longer be used: expired sessions and one-time links.
export interface CredentialRetention {
  // Sessions past their end date, or idle since before `idleBefore`.
  deleteExpiredSessions(input: { now: Date; idleBefore: Date }): Promise<number>;
  // Expired links, and links already used (password reset, activation).
  deleteSpentTokens(now: Date): Promise<number>;
}
