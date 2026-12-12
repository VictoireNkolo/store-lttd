import { getMessages } from "@/shared/i18n/messages";
import type { ProductDetailView, StockState } from "../../application/storefront-types";

type Cell = StockState | "none";

// Colors x sizes (FO-04 §2): every cell has a symbol and a text label, never a color alone.
const SYMBOLS: Record<Cell, string> = { in: "✓", low: "!", out: "—", none: "·" };

export function AvailabilityMatrix({ product }: { product: Pick<ProductDetailView, "colors" | "sizes" | "variants"> }) {
  const text = getMessages().product;
  const labels: Record<Cell, string> = { in: text.matrixIn, low: text.matrixLow, out: text.matrixOut, none: text.matrixNone };
  const cellOf = (colorId: string, size: string): Cell => product.variants.find((variant) => variant.colorId === colorId && variant.size === size)?.state ?? "none";

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-small">
        <caption className="sr-only">{text.matrix}</caption>
        <thead>
          <tr>
            <th scope="col" className="p-2 text-left font-heading text-caption uppercase tracking-widest text-muted">
              {text.color}
            </th>
            {product.sizes.map((size) => (
              <th key={size} scope="col" className="p-2 text-center font-heading text-caption uppercase tracking-widest text-muted">
                {size}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {product.colors.map((color) => (
            <tr key={color.id} className="border-t border-border">
              <th scope="row" className="p-2 text-left font-body font-semibold">
                {color.name}
              </th>
              {product.sizes.map((size) => {
                const cell = cellOf(color.id, size);
                return (
                  <td key={size} className="p-2 text-center" data-state={cell}>
                    <span aria-hidden="true" title={labels[cell]}>
                      {SYMBOLS[cell]}
                    </span>
                    <span className="sr-only">{labels[cell]}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
