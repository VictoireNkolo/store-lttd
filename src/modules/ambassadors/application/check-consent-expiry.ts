import type { Clock } from "@/shared/kernel/clock";
import { daysBefore } from "@/shared/kernel/retention";
import type { ConsentExpiryReader } from "../ports/consent-expiry";
import { CONSENT_ALERT_DAYS } from "./ambassador";

// The hiding is computed at each read (`isDisplayable`), so nothing is rewritten here. The task only reports the
// consents that just ended (the caller then refreshes the cached pages that show the profiles) and those that
// end within the alert delay (the dashboard lists them: docs/back-office/04, commun/01 §7).
const RECENTLY_ENDED_DAYS = 2;

export class CheckConsentExpiry {
  constructor(private readonly deps: { reader: ConsentExpiryReader; clock: Clock }) {}

  async execute(): Promise<{ ended: number; endingSoon: number }> {
    const now = this.deps.clock.now();
    const ended = await this.deps.reader.countEndedBetween(daysBefore(now, RECENTLY_ENDED_DAYS), now);
    const endingSoon = await this.deps.reader.countEndingBetween(now, daysBefore(now, -CONSENT_ALERT_DAYS));
    return { ended, endingSoon };
  }
}
