import { describe, expect, it } from "vitest";
import { InvalidSizeGuide } from "./catalog-errors";
import { normalizeSizeGuide, parseSizeGuide } from "./size-guide";

describe("size guide", () => {
  it("[BO-05 §4] keeps the measurements table, trimmed, without its empty rows", () => {
    const guide = normalizeSizeGuide({
      columns: [" S ", "M"],
      rows: [
        { label: " Tour de poitrine (cm) ", values: [" 88–93 ", "94–99"] },
        { label: "", values: ["", " "] },
      ],
    });

    expect(guide).toEqual({ columns: ["S", "M"], rows: [{ label: "Tour de poitrine (cm)", values: ["88–93", "94–99"] }] });
  });

  it("[BO-05 §4] clears the guide when no row is left", () => {
    expect(normalizeSizeGuide({ columns: ["S"], rows: [{ label: " ", values: [""] }] })).toBeNull();
    expect(normalizeSizeGuide(null)).toBeNull();
  });

  it("refuses a row whose values do not match the columns, a row without label and an empty column", () => {
    expect(() => normalizeSizeGuide({ columns: ["S", "M"], rows: [{ label: "Poitrine", values: ["88"] }] })).toThrow(InvalidSizeGuide);
    expect(() => normalizeSizeGuide({ columns: ["S"], rows: [{ label: "", values: ["88"] }] })).toThrow(InvalidSizeGuide);
    expect(() => normalizeSizeGuide({ columns: ["S", " "], rows: [{ label: "Poitrine", values: ["88", "90"] }] })).toThrow(InvalidSizeGuide);
  });

  it("reads a stored guide and ignores a malformed one", () => {
    expect(parseSizeGuide({ columns: ["S"], rows: [{ label: "Poitrine", values: ["88"] }] })).toEqual({ columns: ["S"], rows: [{ label: "Poitrine", values: ["88"] }] });
    expect(parseSizeGuide({ columns: "S" })).toBeNull();
    expect(parseSizeGuide(null)).toBeNull();
  });
});
