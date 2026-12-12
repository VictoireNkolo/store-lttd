// Client cart (docs/front-office/06 §2): no price is ever stored, the server re-checks prices and stock.
export const CART_STORAGE_KEY = "ltdd-panier";
export const MAX_LINE_QUANTITY = 99;

export type CartLine = { variantId: string; ref: string; color: string; size: string; quantity: number };

function clampQuantity(quantity: number): number {
  return Math.min(MAX_LINE_QUANTITY, Math.max(0, Math.floor(quantity)));
}

// Adding a variant already in the cart increases its quantity instead of adding a line.
export function addLine(lines: readonly CartLine[], line: CartLine): CartLine[] {
  const existing = lines.find((candidate) => candidate.variantId === line.variantId);
  if (!existing) return line.quantity > 0 ? [...lines, { ...line, quantity: clampQuantity(line.quantity) }] : [...lines];
  return setLineQuantity(lines, line.variantId, existing.quantity + line.quantity);
}

export function setLineQuantity(lines: readonly CartLine[], variantId: string, quantity: number): CartLine[] {
  const clamped = clampQuantity(quantity);
  if (clamped === 0) return removeLine(lines, variantId);
  return lines.map((line) => (line.variantId === variantId ? { ...line, quantity: clamped } : line));
}

export function removeLine(lines: readonly CartLine[], variantId: string): CartLine[] {
  return lines.filter((line) => line.variantId !== variantId);
}

export function countItems(lines: readonly CartLine[]): number {
  return lines.reduce((total, line) => total + line.quantity, 0);
}

// Storage is user-controlled: anything malformed is dropped rather than trusted.
export function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.reduce<CartLine[]>((lines, item: unknown) => {
    if (!isCartLine(item)) return lines;
    return addLine(lines, { variantId: item.variantId, ref: item.ref, color: item.color, size: item.size, quantity: item.quantity });
  }, []);
}

function isCartLine(item: unknown): item is CartLine {
  if (typeof item !== "object" || item === null) return false;
  const line = item as Record<string, unknown>;
  return (
    typeof line.variantId === "string" &&
    line.variantId.length > 0 &&
    typeof line.ref === "string" &&
    typeof line.color === "string" &&
    typeof line.size === "string" &&
    typeof line.quantity === "number" &&
    Number.isFinite(line.quantity)
  );
}
