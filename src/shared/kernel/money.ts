import { DomainError } from "./errors";

const NARROW_NO_BREAK_SPACE = " ";
const NO_BREAK_SPACE = " ";

export class InvalidAmount extends DomainError {
  constructor(value: number) {
    super("INVALID_AMOUNT", `Amount must be a non-negative integer of FCFA, received ${value}.`);
  }
}

export type Fcfa = number & { readonly __brand: "Fcfa" };

export function fcfa(value: number): Fcfa {
  if (!Number.isInteger(value) || value < 0) throw new InvalidAmount(value);
  return value as Fcfa;
}

export function roundToNearest(value: number, step: number): Fcfa {
  return fcfa(Math.round(value / step) * step);
}

// 12 000 FCFA: narrow no-break space between thousands, no-break space before the currency (charter rule 9).
export function formatPrice(amount: Fcfa): string {
  const digits = String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NO_BREAK_SPACE);
  return `${digits}${NO_BREAK_SPACE}FCFA`;
}
