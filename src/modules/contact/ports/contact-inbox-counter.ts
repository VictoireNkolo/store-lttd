// Public port of the contact module: the number of messages the team has not processed yet
// (dashboard card and counter of the admin top bar, docs/back-office/09 §2).
export interface ContactInboxCounter {
  toProcessCount(): Promise<number>;
}

export type InboxPreview = { id: string; name: string; subject: string; excerpt: string; createdAt: Date };

// The latest messages not processed yet, for the dashboard block (docs/back-office/04 §3), most recent first.
export interface ContactInboxPreview {
  recentToProcess(limit: number): Promise<InboxPreview[]>;
}
