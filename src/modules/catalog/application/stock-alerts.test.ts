import { describe, expect, it } from "vitest";
import { RecordingAdminNotifier } from "@/modules/notifications/testing/in-memory-notifications";
import type { StockLevel } from "../ports/stock-levels";
import { AlertingStockLedger, StockAlerts, stockAlertKind } from "./stock-alerts";
import type { StockLedger, StockMove } from "../ports/orderable-variants";

const level = (overrides: Partial<StockLevel> = {}): StockLevel => ({ variantId: "v1", productId: "p1", productName: "Chemise God's Time", sku: "LTDD-001-NOIR-M", stock: 1, enabled: true, productThreshold: null, ...overrides });

function setup(levels: StockLevel[]) {
  const notifier = new RecordingAdminNotifier();
  const stockLevels = { of: async (ids: readonly string[]) => levels.filter((item) => ids.includes(item.variantId)) };
  const alerts = new StockAlerts({ levels: stockLevels, notifier, defaultThreshold: async () => 2 });
  return { notifier, alerts };
}

describe("stock alerts (BO-09 §4, decision of 17 Dec 2026)", () => {
  it("[BO-09.9] tells when a stock crosses the threshold downwards and when it reaches zero, once", () => {
    expect(stockAlertKind(5, 2, 2)).toBe("lowStock");
    expect(stockAlertKind(3, 1, 2)).toBe("lowStock");
    expect(stockAlertKind(2, 1, 2)).toBeNull();
    expect(stockAlertKind(5, 0, 2)).toBe("soldOut");
    expect(stockAlertKind(1, 0, 2)).toBe("soldOut");
    expect(stockAlertKind(0, 0, 2)).toBeNull();
    expect(stockAlertKind(1, 5, 2)).toBeNull();
    expect(stockAlertKind(3, 1, 0)).toBeNull();
  });

  it("[BO-09.9] notifies the readers of the stock module with the product, the SKU, the stock left and the product screen", async () => {
    const { notifier, alerts } = setup([level({ stock: 1 })]);

    await alerts.afterChange([{ variantId: "v1", stockBefore: 4 }]);

    expect(notifier.requests).toEqual([
      { kind: "stock.lowStock", permission: "stock", subjectKey: "v1", data: { product: "Chemise God's Time", sku: "LTDD-001-NOIR-M", stock: 1 }, href: "/admin/produits/p1" },
    ]);
  });

  it("[BO-09.9] uses the threshold of the product when it has one, and ignores disabled variants", async () => {
    const { notifier, alerts } = setup([level({ variantId: "v1", stock: 4, productThreshold: 5 }), level({ variantId: "v2", stock: 0, enabled: false })]);

    await alerts.afterChange([
      { variantId: "v1", stockBefore: 6 },
      { variantId: "v2", stockBefore: 3 },
    ]);

    expect(notifier.requests.map((request) => [request.subjectKey, request.kind])).toEqual([["v1", "stock.lowStock"]]);
  });

  it("[BO-09.9] a reservation that empties a variant notifies it as sold out; a refused reservation notifies nothing", async () => {
    const levels = [level({ stock: 0 })];
    const { notifier, alerts } = setup(levels);
    let shortages: { variantId: string; requested: number; available: number }[] = [];
    const inner: StockLedger = { reserve: async () => shortages, release: async () => {}, holdVariants: async () => {} };
    const ledger = new AlertingStockLedger(inner, alerts);
    const moves: StockMove[] = [
      { variantId: "v1", quantity: 1 },
      { variantId: "v1", quantity: 2 },
    ];

    expect(await ledger.reserve(moves)).toEqual([]);
    expect(notifier.requests.map((request) => request.kind)).toEqual(["stock.soldOut"]);

    shortages = [{ variantId: "v1", requested: 3, available: 0 }];
    expect(await ledger.reserve(moves)).toEqual(shortages);
    expect(notifier.requests).toHaveLength(1);
  });
});
