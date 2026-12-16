import { describe, expect, it } from "vitest";
import { bestFormatFor, cropWindow, isPublicFileName, mimeOfPublicFile, storageKeysOf } from "./media-files";

describe("crop window around the focal point", () => {
  const card = { width: 1200, height: 630 };

  it("centres a landscape picture on the focal point and stays inside it", () => {
    const window = cropWindow({ width: 2400, height: 2400 }, card, { x: 50, y: 50 });
    expect(window).toEqual({ resizeWidth: 1200, resizeHeight: 1200, left: 0, top: 285 });
  });

  it("moves the window to the focal point", () => {
    expect(cropWindow({ width: 2400, height: 2400 }, card, { x: 0, y: 0 }).top).toBe(0);
    expect(cropWindow({ width: 2400, height: 2400 }, card, { x: 100, y: 100 }).top).toBe(570);
    expect(cropWindow({ width: 4800, height: 2400 }, card, { x: 100, y: 50 })).toMatchObject({ resizeWidth: 1260, left: 60, top: 0 });
    expect(cropWindow({ width: 4800, height: 2400 }, card, { x: 0, y: 50 }).left).toBe(0);
  });

  it("never leaves the picture, even with the focal point on an edge", () => {
    const window = cropWindow({ width: 3000, height: 1000 }, card, { x: 100, y: 100 });
    expect(window.left + card.width).toBeLessThanOrEqual(window.resizeWidth);
    expect(window.top + card.height).toBeLessThanOrEqual(window.resizeHeight);
  });

  it("enlarges a small source so that it still covers the card", () => {
    const window = cropWindow({ width: 600, height: 300 }, card, { x: 50, y: 50 });
    expect(window.resizeWidth).toBeGreaterThanOrEqual(card.width);
    expect(window.resizeHeight).toBeGreaterThanOrEqual(card.height);
  });
});

describe("public files", () => {
  it("serves generated sizes, SVG and PDF, never the raster original", () => {
    for (const name of ["w480.webp", "w768.webp", "w1200.webp", "w1920.webp", "og.webp", "original.svg", "original.pdf"]) expect(isPublicFileName(name)).toBe(true);
    for (const name of ["original.jpg", "original.png", "w100.webp", "../w480.webp", "w480.webp/../x", "og.webp.html", ""]) expect(isPublicFileName(name)).toBe(false);
  });

  it("gives the content type of a public file", () => {
    expect(mimeOfPublicFile("w480.webp")).toBe("image/webp");
    expect(mimeOfPublicFile("original.svg")).toBe("image/svg+xml");
    expect(mimeOfPublicFile("original.pdf")).toBe("application/pdf");
  });
});

describe("formats", () => {
  const media = {
    id: "m",
    revision: 3,
    mime: "image/jpeg",
    formats: [480, 768, 1200, 1920].map((width) => ({ name: `w${width}`, width, height: width, mime: "image/webp" })).concat([{ name: "og", width: 1200, height: 630, mime: "image/webp" }]),
  };

  it("picks the smallest generated size wide enough, never the Open Graph card", () => {
    expect(bestFormatFor(media, 300)?.name).toBe("w480");
    expect(bestFormatFor(media, 800)?.name).toBe("w1200");
    expect(bestFormatFor(media, 5000)?.name).toBe("w1920");
    expect(bestFormatFor({ formats: [] }, 800)).toBeNull();
  });

  it("lists every stored key of the current revision", () => {
    expect(storageKeysOf({ ...media, folder: "products" })).toEqual(["m/3/original.jpg", "m/3/w480.webp", "m/3/w768.webp", "m/3/w1200.webp", "m/3/w1920.webp", "m/3/og.webp"]);
  });

  it("keys the files of a private folder under their own prefix, which the public route never builds", () => {
    expect(storageKeysOf({ id: "m", revision: 1, mime: "application/pdf", formats: [], folder: "consents" })).toEqual(["private/m/1/original.pdf"]);
  });
});
