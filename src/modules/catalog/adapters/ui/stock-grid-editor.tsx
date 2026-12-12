"use client";

import { useState, useTransition } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import { FormMessage } from "@/shared/ui/form-message";
import type { StockGrid } from "../../ports/catalog-admin-queries";
import { updateVariantStockAction, type ActionResult } from "../in/next/product-actions";

type Cell = StockGrid["cells"][number];

// Colors × sizes grid, editable with the `stock` permission (CDC 15.5, BO-02.2).
export function StockGridEditor({ grid, editable }: { grid: StockGrid; editable: boolean }) {
  const text = getMessages().admin.products;
  const [cells, setCells] = useState(grid.cells);
  const [result, setResult] = useState<ActionResult>({});
  const [pending, startTransition] = useTransition();

  if (grid.colors.length === 0) return <p className="text-small text-muted">{text.noVariants}</p>;

  const cellAt = (colorId: string, size: string) => cells.find((cell) => cell.colorId === colorId && cell.size === size);

  function save(cell: Cell, changes: Partial<Pick<Cell, "stock" | "enabled">>) {
    const next = { ...cell, ...changes };
    setCells((current) => current.map((candidate) => (candidate.variantId === cell.variantId ? next : candidate)));
    startTransition(async () => {
      const outcome = await updateVariantStockAction({ productId: grid.productId, variantId: cell.variantId, stock: next.stock, enabled: next.enabled });
      setResult(outcome);
      if (outcome.error) setCells((current) => current.map((candidate) => (candidate.variantId === cell.variantId ? cell : candidate)));
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-m border border-border">
        <table className="w-full min-w-max border-collapse text-small">
          <caption className="sr-only">{text.stockGrid}</caption>
          <thead>
            <tr className="bg-surface-2">
              <th scope="col" className="px-3 py-2 text-left font-heading text-caption uppercase tracking-wider text-muted" />
              {grid.sizes.map((size) => (
                <th key={size} scope="col" className="p-2 text-center font-heading text-caption uppercase tracking-wider text-muted">
                  {size}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.colors.map((color) => (
              <tr key={color.id} className="border-t border-border">
                <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="size-4 rounded-pill border border-border" style={{ backgroundColor: color.hex }} />
                    {color.name}
                  </span>
                </th>
                {grid.sizes.map((size) => {
                  const cell = cellAt(color.id, size);
                  if (!cell) return <td key={size} className="p-2 text-center text-disabled">—</td>;
                  return (
                    <td key={size} className={cn("p-2 text-center", !cell.enabled && "opacity-50")}>
                      <div className="flex flex-col items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          defaultValue={cell.stock}
                          disabled={!editable || pending}
                          aria-label={text.stockFor.replace("{color}", color.name).replace("{size}", size)}
                          title={cell.sku}
                          onBlur={(event) => {
                            const stock = Number(event.currentTarget.value);
                            if (stock !== cell.stock) save(cell, { stock });
                          }}
                          className={cn(
                            "min-h-11 w-16 rounded-m border border-border bg-surface-2 px-2 text-center tabular-nums",
                            cell.enabled && cell.stock === 0 && "border-danger text-danger-text",
                          )}
                        />
                        <input
                          type="checkbox"
                          checked={cell.enabled}
                          disabled={!editable || pending}
                          aria-label={text.enabledFor.replace("{color}", color.name).replace("{size}", size)}
                          onChange={(event) => save(cell, { enabled: event.currentTarget.checked })}
                          className="size-5 accent-ltdd-jaune"
                        />
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div aria-live="polite">
        {result.error ? <FormMessage tone="error">{result.error}</FormMessage> : null}
        {result.ok ? <FormMessage tone="success">{result.ok}</FormMessage> : null}
      </div>
    </div>
  );
}
