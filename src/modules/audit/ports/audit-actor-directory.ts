export type AuditActor = { id: string; name: string; email: string };

// The journal only stores user identifiers: names come from the identity module through this port.
export interface AuditActorDirectory {
  list(): Promise<AuditActor[]>;
}
