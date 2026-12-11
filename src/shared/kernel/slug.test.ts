import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("removes accents, apostrophes and punctuation", () => {
    expect(slugify("Cadran d'or")).toBe("cadran-d-or");
    expect(slugify("  Démembrés & Vestes ")).toBe("demembres-vestes");
    expect(slugify("Le Temps Coule")).toBe("le-temps-coule");
  });
});
