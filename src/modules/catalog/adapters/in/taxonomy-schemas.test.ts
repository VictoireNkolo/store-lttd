import { describe, expect, it } from "vitest";
import { TAXONOMY_SCHEMAS } from "./taxonomy-schemas";

const category = { typeId: "type-1", name: "Hauts", slug: "hauts", status: "published" };
const brand = { name: "LTDD", slug: "ltdd", status: "published" };
const series = { brandId: "brand-1", name: "Bandeau", slug: "bandeau", background: "dark", collection: "", status: "published" };

describe("taxonomy schemas", () => {
  it("[BO-05] reads the chosen images of a category, a brand and a series", () => {
    expect(TAXONOMY_SCHEMAS.category.parse({ ...category, imageId: "tile", bannerId: "banner" })).toMatchObject({ imageId: "tile", bannerId: "banner" });
    expect(TAXONOMY_SCHEMAS.brand.parse({ ...brand, logoLightId: "light", logoDarkId: "dark", bannerId: "banner" })).toMatchObject({ logoLightId: "light", logoDarkId: "dark", bannerId: "banner" });
    expect(TAXONOMY_SCHEMAS.series.parse({ ...series, visualId: "visual" })).toMatchObject({ visualId: "visual" });
  });

  it("[BO-05] clears an image that the media picker no longer sends", () => {
    expect(TAXONOMY_SCHEMAS.category.parse(category)).toMatchObject({ imageId: null, bannerId: null });
    expect(TAXONOMY_SCHEMAS.brand.parse({ ...brand, logoDarkId: "" })).toMatchObject({ logoLightId: null, logoDarkId: null, bannerId: null });
    expect(TAXONOMY_SCHEMAS.series.parse(series)).toMatchObject({ visualId: null });
  });

  it("[BO-05 §4] reads the size guide sent as JSON, and no guide when the field is empty", () => {
    const guide = { columns: ["S", "M"], rows: [{ label: "Poitrine", values: ["88", "94"] }] };
    const chart = { name: "Adultes", slug: "adult", sizes: "S, M" };

    expect(TAXONOMY_SCHEMAS.sizeChart.parse({ ...chart, guide: JSON.stringify(guide) })).toEqual({ ...chart, sizes: ["S", "M"], guide, guideText: null });
    expect(TAXONOMY_SCHEMAS.sizeChart.parse({ ...chart, guide: "" })).toMatchObject({ guide: null });
    expect(TAXONOMY_SCHEMAS.sizeChart.safeParse({ ...chart, guide: "{not json" }).success).toBe(false);
    expect(TAXONOMY_SCHEMAS.sizeChart.safeParse({ ...chart, guide: JSON.stringify({ columns: ["S"], rows: [{ label: "x".repeat(61), values: ["1"] }] }) }).success).toBe(false);
  });

  it("[BO-05 §4] reads the free text of a guide sent as a JSON document, and none when the field is empty", () => {
    const chart = { name: "Taille unique", slug: "one-size", sizes: "Unique", guide: "" };
    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Mesurez à plat." }] }] };

    expect(TAXONOMY_SCHEMAS.sizeChart.parse({ ...chart, guideText: JSON.stringify(doc) })).toMatchObject({ guideText: doc });
    expect(TAXONOMY_SCHEMAS.sizeChart.parse({ ...chart, guideText: "" })).toMatchObject({ guideText: null });
    expect(TAXONOMY_SCHEMAS.sizeChart.parse(chart)).toMatchObject({ guideText: null });
    expect(TAXONOMY_SCHEMAS.sizeChart.safeParse({ ...chart, guideText: "{not json" }).success).toBe(false);
    expect(TAXONOMY_SCHEMAS.sizeChart.safeParse({ ...chart, guideText: "x".repeat(100_001) }).success).toBe(false);
  });

  it("refuses an image identifier that is too long", () => {
    expect(TAXONOMY_SCHEMAS.series.safeParse({ ...series, visualId: "x".repeat(65) }).success).toBe(false);
  });
});
