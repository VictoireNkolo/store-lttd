import type { StockLedger, StockMove } from "@/modules/catalog/ports/orderable-variants";
import { InsufficientStock, stockMoves, type OrderLine } from "./order";

type DescribedLine = Pick<OrderLine, "variantId" | "quantity" | "productName" | "color" | "size">;

// ReserveStock (docs/commun/02 §6): atomic decrement of every line, or InsufficientStock with the lines concerned.
// The caller's transaction is rolled back by the error.
export async function reserveStock(stock: StockLedger, lines: readonly DescribedLine[], moves: readonly StockMove[] = stockMoves(lines)): Promise<void> {
  const shortages = await stock.reserve(moves);
  if (shortages.length === 0) return;
  throw new InsufficientStock(
    shortages.map((shortage) => {
      const line = lines.find((candidate) => candidate.variantId === shortage.variantId);
      return { variantId: shortage.variantId, productName: line?.productName ?? "", color: line?.color ?? "", size: line?.size ?? "", requested: shortage.requested, available: shortage.available };
    }),
  );
}
