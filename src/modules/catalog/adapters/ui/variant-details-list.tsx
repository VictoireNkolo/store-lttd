import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { TextField } from "@/shared/ui/text-field";
import type { StockGrid } from "../../ports/catalog-admin-queries";
import { deleteVariantAction, updateVariantDetailsAction } from "../in/next/product-actions";

type VariantDetailsListProps = {
  grid: StockGrid;
  // Displayed price of each variant, computed by the campaigns port on the server.
  displayPrices: Record<string, number>;
};

// SKU and specific price of each variant, and deletion of a combination (BO-05 §7). Rendered only with the
// `products` right: the order manager keeps the stock grid alone (BO-02 §2).
export function VariantDetailsList({ grid, displayPrices }: VariantDetailsListProps) {
  const text = getMessages().admin.products.variants;
  if (grid.cells.length === 0) return null;
  const colorName = new Map(grid.colors.map((color) => [color.id, color.name]));
  const sizeOrder = (size: string) => grid.sizes.indexOf(size);
  const cells = [...grid.cells].sort((a, b) => grid.colors.findIndex((color) => color.id === a.colorId) - grid.colors.findIndex((color) => color.id === b.colorId) || sizeOrder(a.size) - sizeOrder(b.size));

  return (
    <details className="rounded-m border border-border">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">{text.title}</summary>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <p className="max-w-prose text-small text-muted">{text.intro}</p>
        <ul className="flex flex-col gap-3">
          {cells.map((cell) => {
            const label = text.variant.replace("{color}", colorName.get(cell.colorId) ?? "").replace("{size}", cell.size);
            const displayed = displayPrices[cell.variantId];
            return (
              <li key={cell.variantId} className="flex flex-col gap-3 rounded-m border border-border bg-surface-2 p-3" aria-label={label}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">{label}</p>
                  {displayed !== undefined ? <p className="text-small text-muted">{text.displayed.replace("{price}", formatPrice(fcfa(displayed)))}</p> : null}
                </div>
                <ActionForm action={updateVariantDetailsAction} submitLabel={getMessages().admin.common.save} fieldsClassName="grid gap-3 md:grid-cols-2">
                  <input type="hidden" name="productId" value={grid.productId} />
                  <input type="hidden" name="variantId" value={cell.variantId} />
                  <TextField label={text.sku} name="sku" defaultValue={cell.sku} required maxLength={80} />
                  <TextField label={text.price} name="price" type="number" inputMode="numeric" min={1} defaultValue={cell.price ?? ""} placeholder={text.pricePlaceholder} />
                </ActionForm>
                <ActionButton
                  action={deleteVariantAction}
                  label={text.delete}
                  ariaLabel={`${text.delete} ${label}`}
                  fields={{ productId: grid.productId, variantId: cell.variantId }}
                  variant="ghost"
                  confirm={{ title: text.deleteTitle, message: text.deleteText.replace("{variant}", label), confirmLabel: text.delete }}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
