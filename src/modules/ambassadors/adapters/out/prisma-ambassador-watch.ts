import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { MediaUsability } from "@/shared/kernel/media-references";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// The ambassadors whose document is not yet the signed PDF in the private folder (decision of 16 Dec 2026): "consentement
// à régulariser". A consent never expires (decision of 17 Dec 2026): no alert about its end.
export class PrismaAmbassadorWatch implements DashboardWatchSource {
  constructor(
    private readonly client: TransactionClient,
    private readonly media: MediaUsability,
  ) {}

  async watch(): Promise<WatchItem[]> {
    return reported([{ code: "consentsToRegularize", count: await this.countToRegularize() }]);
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
