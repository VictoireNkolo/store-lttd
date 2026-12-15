// Retention of the journal (docs/back-office/10 §3: 12 months). The journal is append-only for the admin screens
// (a database trigger refuses any UPDATE): only this port deletes, and only by age.
export interface AuditRetention {
  deleteCreatedBefore(cutoff: Date): Promise<number>;
}
