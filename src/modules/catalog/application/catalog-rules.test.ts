import { describe, expect, it } from "vitest";
import { InvalidCategoryAssignment, InvalidCategoryParent } from "./catalog-errors";
import { assertAssignments, assertValidParent } from "./category-rules";
import { checkPublication } from "./publication-check";
import { buildSku, generateMissingVariants, variantState } from "./variants";

describe("buildSku", () => {
  it("builds {ref}-{COLOR}-{SIZE} without accents or separators", () => {
    expect(buildSku("LTDD-TS-001", "bleu-ciel", "XXL")).toBe("LTDD-TS-001-BLEUCIEL-XXL");
    expect(buildSku("ltdd-ch-002", "noir", "Unique")).toBe("LTDD-CH-002-NOIR-UNIQUE");
  });
});

describe("[BO-05.5] generateMissingVariants", () => {
  const colors = [
    { id: "c-black", code: "noir" },
    { id: "c-green", code: "vert" },
  ];

  it("creates every color × size combination", () => {
    const variants = generateMissingVariants({ ref: "LTDD-TS-001", colors, sizes: ["S", "M"], existing: [] });

    expect(variants.map((variant) => `${variant.colorId}/${variant.size}`)).toEqual(["c-black/S", "c-black/M", "c-green/S", "c-green/M"]);
    expect(variants.every((variant) => variant.stock === 0 && variant.enabled)).toBe(true);
  });

  it("keeps existing combinations untouched (no stock overwritten)", () => {
    const variants = generateMissingVariants({
      ref: "LTDD-TS-001",
      colors,
      sizes: ["S", "M"],
      existing: [{ colorId: "c-black", size: "S" }],
    });

    expect(variants.map((variant) => `${variant.colorId}/${variant.size}`)).toEqual(["c-black/M", "c-green/S", "c-green/M"]);
  });
});

describe("variantState", () => {
  it.each([
    [{ enabled: false, stock: 10 }, "disabled"],
    [{ enabled: true, stock: 0 }, "soldOut"],
    [{ enabled: true, stock: 2 }, "lowStock"],
    [{ enabled: true, stock: 3 }, "inStock"],
  ] as const)("%o is %s with a threshold of 2", (variant, expected) => {
    expect(variantState(variant, 2)).toBe(expected);
  });
});

describe("[BO-05.4] checkPublication", () => {
  const requiredTypes = [
    { id: "t-public", name: "Public" },
    { id: "t-article", name: "Type d'article" },
  ];
  const complete = { imageCount: 1, basePrice: 10000, categoryTypeIds: ["t-public", "t-article"], variants: [{ enabled: true, stock: 1 }] };

  it("accepts a complete product", () => {
    expect(checkPublication(complete, requiredTypes)).toEqual([]);
  });

  it("lists every missing element", () => {
    const issues = checkPublication(
      { imageCount: 0, basePrice: 0, categoryTypeIds: ["t-public"], variants: [{ enabled: true, stock: 0 }, { enabled: false, stock: 5 }] },
      requiredTypes,
    );

    expect(issues).toEqual([
      { code: "missingImage" },
      { code: "missingPrice" },
      { code: "missingCategory", typeId: "t-article", typeName: "Type d'article" },
      { code: "noAvailableVariant" },
    ]);
  });
});

describe("category rules", () => {
  it("accepts a parent of the same type at the first level", () => {
    expect(() => assertValidParent({ id: null, typeId: "t", parentId: "p" }, { id: "p", typeId: "t", parentId: null })).not.toThrow();
  });

  it.each([
    ["self", { id: "c", typeId: "t", parentId: null }, { id: "c", typeId: "t", parentId: null }],
    ["otherType", { id: null, typeId: "t", parentId: null }, { id: "p", typeId: "other", parentId: null }],
    ["tooDeep", { id: null, typeId: "t", parentId: null }, { id: "p", typeId: "t", parentId: "grand-parent" }],
  ] as const)("refuses a parent: %s", (reason, category, parent) => {
    expect(() => assertValidParent(category, parent)).toThrow(new InvalidCategoryParent(reason));
  });

  it("allows one category only for a single-assignment type", () => {
    const types = [{ id: "t-article", name: "Type d'article", assignment: "single" as const }, { id: "t-public", name: "Public", assignment: "multiple" as const }];

    expect(() => assertAssignments([{ typeId: "t-public" }, { typeId: "t-public" }, { typeId: "t-article" }], types)).not.toThrow();
    expect(() => assertAssignments([{ typeId: "t-article" }, { typeId: "t-article" }], types)).toThrow(InvalidCategoryAssignment);
  });
});
