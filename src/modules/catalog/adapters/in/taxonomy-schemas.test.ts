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

  it("refuses an image identifier that is too long", () => {
    expect(TAXONOMY_SCHEMAS.series.safeParse({ ...series, visualId: "x".repeat(65) }).success).toBe(false);
  });
});
