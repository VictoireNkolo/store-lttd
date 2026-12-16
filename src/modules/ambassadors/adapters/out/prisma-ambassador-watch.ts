import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { MediaUsability } from "@/shared/kernel/media-references";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

const CONSENT_WARNING_DAYS = 30;
const DAY_MS = 86_400_000;

// Image rights that end within 30 days: the ambassador must be renewed or unpublished (BO-04 §3). And the ambassadors whose
// document is not yet the signed PDF in the private folder (decision of 16 Dec 2026): "consentement à régulariser".
export class PrismaAmbassadorWatch implements DashboardWatchSource {
  constructor(
    private readonly client: TransactionClient,
    private readonly media: MediaUsability,
  ) {}

  async watch(now: Date): Promise<WatchItem[]> {
    const [expiringConsents, consentsToRegularize] = await Promise.all([
      this.client.ambassador.count({
        where: { deletedAt: null, status: "published", consentEndDate: { gt: now, lte: new Date(now.getTime() + CONSENT_WARNING_DAYS * DAY_MS) } },
      }),
      this.countToRegularize(),
    ]);
    return reported([
      { code: "expiringConsents", count: expiringConsents },
      { code: "consentsToRegularize", count: consentsToRegularize },
    ]);
  }

  // A document that exists but is not a PDF of the private folder (an older upload): never deleted, to be replaced. The
  // ambassadors in the trash count too: they come back with this document.
  private async countToRegularize(): Promise<number> {
    const rows = await this.client.ambassador.findMany({ where: { consentDocumentId: { not: null } }, select: { consentDocumentId: true } });
    const ids = [...new Set(rows.flatMap((row) => (row.consentDocumentId ? [row.consentDocumentId] : [])))];
    if (ids.length === 0) return 0;
    const regular = new Set((await this.media.usabilityOf(ids)).filter((item) => item.private === true && item.kind === "pdf").map((item) => item.id));
    return rows.filter((row) => row.consentDocumentId && !regular.has(row.consentDocumentId)).length;
  }
}
