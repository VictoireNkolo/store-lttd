import { describe, expect, it } from "vitest";
import { addLine, countItems, MAX_LINE_QUANTITY, parseStoredCart, removeLine, setLineQuantity, type CartLine } from "./cart-lines";

const tee: CartLine = { variantId: "v1", ref: "LTDD-001", color: "Noir", size: "M", quantity: 1 };
const cap: CartLine = { variantId: "v2", ref: "LTDD-002", color: "Blanc", size: "Unique", quantity: 2 };

describe("cart lines", () => {
  it("adds a new variant as a new line", () => {
    expect(addLine([tee], cap)).toEqual([tee, cap]);
  });

  it("increases the quantity when the variant is already in the cart", () => {
    expect(addLine([tee], { ...tee, quantity: 2 })).toEqual([{ ...tee, quantity: 3 }]);
  });

  it("caps the quantity of a line", () => {
    expect(setLineQuantity([tee], "v1", 500)).toEqual([{ ...tee, quantity: MAX_LINE_QUANTITY }]);
  });

  it("removes the line when the quantity falls to zero", () => {
    expect(setLineQuantity([tee, cap], "v1", 0)).toEqual([cap]);
    expect(removeLine([tee, cap], "v2")).toEqual([tee]);
  });

  it("counts the items", () => {
    expect(countItems([tee, cap])).toBe(3);
  });
});

describe("stored cart", () => {
  it("reads the lines saved in the browser", () => {
    expect(parseStoredCart(JSON.stringify([tee, cap]))).toEqual([tee, cap]);
  });

  it("drops anything malformed and never keeps a price", () => {
    const stored = JSON.stringify([{ ...tee, price: 1 }, { variantId: "", quantity: 1 }, "x", { ...cap, quantity: "2" }]);
    expect(parseStoredCart(stored)).toEqual([tee]);
    expect(parseStoredCart("not json")).toEqual([]);
    expect(parseStoredCart(null)).toEqual([]);
  });
});
