import type { Clock } from "@/shared/kernel/clock";
import { daysBefore } from "@/shared/kernel/retention";
import type { PartnerExpiryReader } from "../ports/partner-expiry";

// The hiding at `endsAt` is computed at each read (`isActiveAt`), so nothing is rewritten here: the task reports the
// partners that just stopped being shown, so that the caller refreshes the cached pages (docs/commun/01 §7).
const RECENTLY_ENDED_DAYS = 2;

export class CheckPartnerExpiry {
  constructor(private readonly deps: { reader: PartnerExpiryReader; clock: Clock }) {}

  async execute(): Promise<{ ended: number }> {
    const now = this.deps.clock.now();
    return { ended: await this.deps.reader.countEndedBetween(daysBefore(now, RECENTLY_ENDED_DAYS), now) };
  }
}
