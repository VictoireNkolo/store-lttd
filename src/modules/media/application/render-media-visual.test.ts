import { describe, expect, it } from "vitest";
import type { Media } from "./media";
import { originalFileNameOf, storageKey } from "./media-files";
import { RenderMediaVisual } from "./render-media-visual";
import { FakeImageProcessor, InMemoryMediaRepository, InMemoryStorage, fakePng } from "../testing/in-memory-media";

const media: Media = {
  id: "m1",
  revision: 2,
  originalName: "Hoodie Noir.png",
  folder: "products",
  mime: "image/png",
  sizeKb: 1,
  width: 2000,
  height: 3000,
  alt: "Hoodie",
  focal: { x: 40, y: 30 },
  crop: null,
  formats: [],
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

describe("RenderMediaVisual", () => {
  it("[BO-08.3] crops the original to the requested size around the focal point", async () => {
    const repository = new InMemoryMediaRepository();
    const storage = new InMemoryStorage();
    const images = new FakeImageProcessor();
    repository.items.set("m1", media);
    await storage.put(storageKey("m1", 2, originalFileNameOf(media)), fakePng(2000, 3000));

    const visual = await new RenderMediaVisual({ repository, storage, images }).render("m1", { width: 1080, height: 1350 });

    expect(images.covers).toEqual([{ width: 1080, height: 1350, focal: { x: 40, y: 30 } }]);
    expect(visual?.fileName).toBe("hoodie-noir-1080x1350.jpg");
  });

  it("[BO-07.9] starts from the manual crop of the media when there is one", async () => {
    const repository = new InMemoryMediaRepository();
    const storage = new InMemoryStorage();
    const images = new FakeImageProcessor();
    repository.items.set("m1", { ...media, crop: { left: 0, top: 5000, width: 10_000, height: 5000 } });
    await storage.put(storageKey("m1", 2, originalFileNameOf(media)), fakePng(2000, 3000));

    await new RenderMediaVisual({ repository, storage, images }).render("m1", { width: 1080, height: 1350 });

    expect(images.extracts).toEqual([{ left: 0, top: 1500, width: 2000, height: 1500 }]);
  });

  it("[FO-08.3] crops the 1200 px file, not the original, for the share card", async () => {
    const repository = new InMemoryMediaRepository();
    const storage = new InMemoryStorage();
    const images = new FakeImageProcessor();
    repository.items.set("m1", { ...media, formats: [{ name: "w1200", width: 1200, height: 1800, mime: "image/webp" }] });
    await storage.put(storageKey("m1", 2, "w1200.webp"), fakePng(1200, 1800));

    expect(await new RenderMediaVisual({ repository, storage, images }).renderFromDerivative("m1", { width: 630, height: 630 })).not.toBeNull();
    expect(images.covers).toEqual([{ width: 630, height: 630, focal: { x: 40, y: 30 } }]);
    // No generated file: nothing is cropped from the original.
    storage.files.clear();
    expect(await new RenderMediaVisual({ repository, storage, images }).renderFromDerivative("m1", { width: 630, height: 630 })).toBeNull();
  });

  it("answers null for an unknown media, a missing file and a non raster media", async () => {
    const repository = new InMemoryMediaRepository();
    const storage = new InMemoryStorage();
    const renderer = new RenderMediaVisual({ repository, storage, images: new FakeImageProcessor() });
    expect(await renderer.render("nope", { width: 10, height: 10 })).toBeNull();
    repository.items.set("m1", media);
    expect(await renderer.render("m1", { width: 10, height: 10 })).toBeNull();
    repository.items.set("m2", { ...media, id: "m2", mime: "image/svg+xml" });
    expect(await renderer.render("m2", { width: 10, height: 10 })).toBeNull();
  });
});
