import type { OrderedVariants } from "../ports/ordered-variants";

// Orders per variant identifier, given by the test; any other variant has none.
export class FixedOrderedVariants implements OrderedVariants {
  constructor(private readonly counts: Record<string, number> = {}) {}

  async ordersReferencing(variantId: string): Promise<number> {
    return this.counts[variantId] ?? 0;
  }
}
