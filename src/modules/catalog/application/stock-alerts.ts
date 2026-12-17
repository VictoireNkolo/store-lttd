import type { AdminNotifier } from "@/modules/notifications/ports/admin-notifier";
import type { StockLedger, StockMove, StockShortage } from "../ports/orderable-variants";
import type { StockLevel, StockLevels } from "../ports/stock-levels";

export type StockAlertKind = "lowStock" | "soldOut";

// A stock going down past the low-stock threshold, or down to zero (BO-09 §4). Never twice for the same drop: a stock
// already under the threshold that goes down again only alerts when it reaches zero.
export function stockAlertKind(before: number, after: number, threshold: number): StockAlertKind | null {
  if (after >= before) return null;
  if (after <= 0) return before > 0 ? "soldOut" : null;
  return after <= threshold && before > threshold ? "lowStock" : null;
}

export type StockBefore = { variantId: string; stockBefore: number };

// What the producers of stock changes call; the composition root may wrap it (isolated in a savepoint).
export type StockAlertReporter = Pick<StockAlerts, "afterChange" | "afterTaken">;

// Admin notifications of the stock (decision of 17 Dec 2026: no e-mail in V1), sent to the readers of the stock module.
// Called in the transaction of the change: the notification is stored with it, or not at all.
export class StockAlerts {
  constructor(private readonly deps: { levels: StockLevels; notifier: AdminNotifier; defaultThreshold: () => Promise<number> }) {}

  async afterChange(previous: readonly StockBefore[]): Promise<void> {
    const before = new Map(previous.map((item) => [item.variantId, item.stockBefore]));
    await this.report([...before.keys()], (level) => before.get(level.variantId));
  }

  // After a reservation: the stock before is the stock now plus what was taken.
  async afterTaken(moves: readonly StockMove[]): Promise<void> {
    const taken = new Map<string, number>();
    for (const move of moves) taken.set(move.variantId, (taken.get(move.variantId) ?? 0) + move.quantity);
    await this.report([...taken.keys()], (level) => level.stock + (taken.get(level.variantId) ?? 0));
  }

  private async report(variantIds: string[], stockBefore: (level: StockLevel) => number | undefined): Promise<void> {
    if (variantIds.length === 0) return;
    const levels = await this.deps.levels.of(variantIds);
    const defaultThreshold = await this.deps.defaultThreshold();
    for (const level of levels) {
      const before = stockBefore(level);
      if (before === undefined || !level.enabled) continue;
      const kind = stockAlertKind(before, level.stock, level.productThreshold ?? defaultThreshold);
      if (!kind) continue;
      await this.deps.notifier.notify({
        kind: `stock.${kind}`,
        permission: "stock",
        subjectKey: level.variantId,
        data: { product: level.productName, sku: level.sku, stock: level.stock },
        href: `/admin/produits/${level.productId}`,
      });
    }
  }
}

// The stock moves of the orders, with the alerts of the variants they bring down.
export class AlertingStockLedger implements StockLedger {
  constructor(
    private readonly inner: StockLedger,
    private readonly alerts: StockAlertReporter,
  ) {}

  async reserve(moves: readonly StockMove[]): Promise<StockShortage[]> {
    const shortages = await this.inner.reserve(moves);
    if (shortages.length === 0) await this.alerts.afterTaken(moves);
    return shortages;
  }

  release(moves: readonly StockMove[]): Promise<void> {
    return this.inner.release(moves);
  }

  holdVariants(variantIds: readonly string[]): Promise<void> {
    return this.inner.holdVariants(variantIds);
  }
}
