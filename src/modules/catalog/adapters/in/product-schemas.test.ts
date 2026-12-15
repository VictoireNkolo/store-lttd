import { describe, expect, it } from "vitest";
import { productFormSchema, productFormValues, variantDetailsSchema } from "./product-schemas";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  const base = { name: "T-shirt Bandeau", ref: "LTDD-TS-001", slug: "t-shirt-bandeau", basePrice: "10000", brandId: "brand-1", sizeChartId: "chart-1" };
  for (const [key, value] of Object.entries({ ...base, ...fields })) data.set(key, value);
  return data;
}

describe("variant details schema", () => {
  it("[BO-05 §7] reads the SKU and the specific price of a variant, an empty price meaning the reference price", () => {
    const ids = { productId: "p1", variantId: "v1" };

    expect(variantDetailsSchema.parse({ ...ids, sku: "LTDD-TS-001-NOIR-M", price: "12000" })).toEqual({ ...ids, sku: "LTDD-TS-001-NOIR-M", price: 12_000 });
    expect(variantDetailsSchema.parse({ ...ids, sku: "LTDD-TS-001-NOIR-M", price: " " })).toMatchObject({ price: null });
    expect(variantDetailsSchema.safeParse({ ...ids, sku: "LTDD", price: "12,5" }).success).toBe(false);
    expect(variantDetailsSchema.safeParse({ ...ids, sku: "x".repeat(81), price: "" }).success).toBe(false);
  });
});

describe("product form schema", () => {
  it("[BO-05 §6] reads the rich description sent as JSON by the editor, an empty field being an empty text", () => {
    const description = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Coton" }] }] };

    expect(productFormSchema.parse(productFormValues(form({ description: JSON.stringify(description) }))).description).toEqual(description);
    expect(productFormSchema.parse(productFormValues(form({}))).description).toEqual({ type: "doc", content: [] });
    expect(productFormSchema.safeParse(productFormValues(form({ description: "{broken" }))).success).toBe(false);
    expect(productFormSchema.safeParse(productFormValues(form({ description: JSON.stringify({ type: "doc", content: [{ type: "text", text: "x".repeat(60_000) }] }) }))).success).toBe(false);
  });

  it("[BO-05 §7] reads the low-stock threshold of the product, empty meaning the Commerce setting", () => {
    expect(productFormSchema.parse(productFormValues(form({ lowStockThreshold: "4" }))).lowStockThreshold).toBe(4);
    expect(productFormSchema.parse(productFormValues(form({ lowStockThreshold: "" }))).lowStockThreshold).toBeNull();
    expect(productFormSchema.safeParse(productFormValues(form({ lowStockThreshold: "-2" }))).success).toBe(false);
    expect(productFormSchema.safeParse(productFormValues(form({ lowStockThreshold: "1.5" }))).success).toBe(false);
  });
});
