// Public port of the contact module: the number of messages the team has not processed yet
// (dashboard card and counter of the admin top bar, docs/back-office/09 §2).
export interface ContactInboxCounter {
  toProcessCount(): Promise<number>;
}
