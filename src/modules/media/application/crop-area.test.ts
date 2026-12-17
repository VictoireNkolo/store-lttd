import { describe, expect, it } from "vitest";
import { CROP_SCALE, cropPixels, defaultCropRatio, editArea, fitRatio, formatAreaStatus, isValidCropArea, moveArea, parseTypedPercent, ratioOf, resizeArea, sameCrop, type CropArea } from "./crop-area";

const full: CropArea = { left: 0, top: 0, width: CROP_SCALE, height: CROP_SCALE };
const centre: CropArea = { left: 2500, top: 2500, width: 5000, height: 5000 };

describe("manual crop area (decision of 17 Dec 2026)", () => {
  it("[BO-07.9] accepts a whole-number area inside the picture, refuses anything else", () => {
    expect(isValidCropArea(centre)).toBe(true);
    expect(isValidCropArea(full)).toBe(true);
    expect(isValidCropArea({ ...centre, left: -1 })).toBe(false);
    expect(isValidCropArea({ ...centre, width: 0 })).toBe(false);
    expect(isValidCropArea({ ...centre, left: 6000 })).toBe(false);
    expect(isValidCropArea({ ...centre, height: 2.5 })).toBe(false);
  });

  it("[BO-07.9] turns the area into pixels of the original, inside its bounds", () => {
    expect(cropPixels(centre, { width: 2000, height: 1000 })).toEqual({ left: 500, top: 250, width: 1000, height: 500 });
    expect(cropPixels({ left: 9999, top: 0, width: 1, height: CROP_SCALE }, { width: 333, height: 100 })).toEqual({ left: 332, top: 0, width: 1, height: 100 });
  });

  it("moves the area without leaving the picture", () => {
    expect(moveArea(centre, 1000, -500)).toEqual({ left: 3500, top: 2000, width: 5000, height: 5000 });
    expect(moveArea(centre, 9000, 9000)).toEqual({ left: 5000, top: 5000, width: 5000, height: 5000 });
    expect(moveArea(centre, -9000, 0)).toEqual({ left: 0, top: 2500, width: 5000, height: 5000 });
  });

  it("resizes from the bottom-right or top-left corner, freely, never below the minimum nor outside", () => {
    expect(resizeArea(centre, "bottomRight", 1000, 500, null, 1)).toEqual({ left: 2500, top: 2500, width: 6000, height: 5500 });
    expect(resizeArea(centre, "topLeft", -1000, -1000, null, 1)).toEqual({ left: 1500, top: 1500, width: 6000, height: 6000 });
    expect(resizeArea(centre, "bottomRight", 9000, 9000, null, 1)).toEqual({ left: 2500, top: 2500, width: 7500, height: 7500 });
    expect(resizeArea(centre, "bottomRight", -9000, -9000, null, 1).width).toBeGreaterThan(0);
  });

  it("keeps the ratio imposed by the usage, in pixels of the original", () => {
    // A 2000 × 1000 picture: a 1:1 square is twice as tall as wide in fractions of the picture.
    const square = fitRatio(full, 1, 2);
    expect(square.width * 2000).toBeCloseTo(square.height * 1000, -2);
    expect(square.height).toBe(CROP_SCALE);
    expect(square.left).toBe(2500);

    const resized = resizeArea(square, "bottomRight", -1000, 0, 1, 2);
    expect(resized.width * 2000).toBeCloseTo(resized.height * 1000, -2);
  });

  it("[BO-07.9] imposes the 4:5 of the product sheet on the photos of the products, leaves the others free", () => {
    expect(defaultCropRatio("products")).toBe("product");
    expect(defaultCropRatio("pages")).toBe("free");
  });

  it("[BO-07.9] applies a typed value inside the picture, with the ratio kept", () => {
    expect(editArea(centre, "width", 6000, null, 1)).toEqual({ ...centre, width: 6000 });
    expect(editArea(centre, "width", 9000, null, 1)).toEqual({ ...centre, width: 7500 });
    expect(editArea(centre, "left", 9000, null, 1)).toEqual({ ...centre, left: 5000 });
    expect(editArea(centre, "width", 6000, 1, 1)).toEqual({ ...centre, width: 6000, height: 6000 });
    expect(editArea(centre, "height", 9000, 1, 1)).toEqual({ ...centre, width: 7500, height: 7500 });
  });

  it("[BO-07.9] finds the proportions of a saved area, to keep them when it is edited again", () => {
    // 4:5 on a 2000 × 1000 picture: 40 % of the width for the whole height.
    expect(ratioOf({ left: 3000, top: 0, width: 4000, height: CROP_SCALE }, 2)).toBe("product");
    expect(ratioOf({ left: 0, top: 0, width: 5000, height: CROP_SCALE }, 2)).toBe("square");
    expect(ratioOf({ left: 0, top: 0, width: 3333, height: CROP_SCALE }, 2)).toBeNull();
  });

  it("[BO-07.9] reads a typed percentage, comma or dot, and leaves an emptied field alone", () => {
    expect(parseTypedPercent("12,5")).toBe(1250);
    expect(parseTypedPercent(" 40.25 ")).toBe(4025);
    expect(parseTypedPercent("")).toBeNull();
    expect(parseTypedPercent("abc")).toBeNull();
  });

  it("[BO-07.9] announces the area in percentages", () => {
    expect(formatAreaStatus("{left} / {top} / {width} × {height}", { left: 3500, top: 1234, width: 2000, height: 5000 })).toBe("35 / 12.34 / 20 × 50");
  });

  it("tells two areas apart, null included", () => {
    expect(sameCrop(centre, { ...centre })).toBe(true);
    expect(sameCrop(centre, null)).toBe(false);
    expect(sameCrop(null, null)).toBe(true);
  });
});
