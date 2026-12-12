export type VariantKey = { colorId: string; size: string };

export type ColorChoice = { id: string; code: string };

export type NewVariant = VariantKey & { sku: string; stock: number; enabled: boolean };

// SKU by default: {ref}-{COLOR}-{SIZE} (docs/commun/02 §1).
export function buildSku(ref: string, colorCode: string, size: string): string {
  const part = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "");
  return `${ref.toUpperCase()}-${part(colorCode)}-${part(size)}`;
}

// Cartesian product colors × sizes, without the combinations that already exist (BO-05.5).
export function generateMissingVariants(input: {
  ref: string;
  colors: ColorChoice[];
  sizes: string[];
  existing: VariantKey[];
}): NewVariant[] {
  const existing = new Set(input.existing.map((variant) => `${variant.colorId}|${variant.size}`));
  return input.colors.flatMap((color) =>
    input.sizes
      .filter((size) => !existing.has(`${color.id}|${size}`))
      .map((size) => ({ colorId: color.id, size, sku: buildSku(input.ref, color.code, size), stock: 0, enabled: true })),
  );
}

export type VariantState = "disabled" | "soldOut" | "lowStock" | "inStock";

// docs/commun/02 §6, "Disponibilité d'une variante".
export function variantState(variant: { enabled: boolean; stock: number }, lowStockThreshold: number): VariantState {
  if (!variant.enabled) return "disabled";
  if (variant.stock <= 0) return "soldOut";
  if (variant.stock <= lowStockThreshold) return "lowStock";
  return "inStock";
}

export function isOrderable(variant: { enabled: boolean; stock: number }): boolean {
  return variant.enabled && variant.stock > 0;
}
