import { describe, expect, it } from "vitest";
import { collectMediaReferences } from "./raw-media-references";

describe("collectMediaReferences", () => {
  it("[BO-07 §5] finds the banner, the share image and the images of any block, even nested or no longer valid for the schema", () => {
    const content = {
      bannerId: "b1",
      seoImageId: "s1",
      blocks: [
        { id: "x", type: "section-v2-unknown", imageId: "i1", extra: { imageIds: ["g1", "g2"] } },
        { type: "timeline", items: [{ imageId: "t1" }, { imageId: null }] },
        { type: "gallery", imageIds: ["g3", 5, ""] },
      ],
    };

    expect(collectMediaReferences(content).map((reference) => reference.id).sort()).toEqual(["b1", "g1", "g2", "g3", "i1", "s1", "t1"]);
    expect(collectMediaReferences(content).find((reference) => reference.id === "b1")?.kind).toBe("banner");
  });

  it("never throws on anything", () => {
    for (const value of [null, undefined, 4, "x", [], [[[]]], { blocks: "broken" }]) expect(collectMediaReferences(value)).toEqual([]);
  });

  it("stops on a very deep structure", () => {
    let deep: unknown = { imageId: "too-deep" };
    for (let level = 0; level < 40; level++) deep = { child: deep };
    expect(collectMediaReferences(deep)).toEqual([]);
  });
});
