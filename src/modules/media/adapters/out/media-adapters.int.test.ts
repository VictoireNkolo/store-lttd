import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { audit } from "@/composition-root";
import { fixedClock } from "@/shared/kernel/clock";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";
import { CropMedia, DeleteMedia, MediaCropSource, ReplaceMediaFile, UpdateMediaDetails, UploadMedia } from "../../application/media-admin";
import { MediaLibrary } from "../../application/media-library";
import { MediaInUse, UnreadableMedia } from "../../application/media-errors";
import type { Media } from "../../application/media";
import { InMemoryMediaUsageSource } from "../../testing/in-memory-media";
import { LocalDiskStorage } from "./local-disk-storage";
import { PrismaMediaRepository } from "./prisma-media-repository";
import { PrismaMediaTransaction } from "./prisma-media-transaction";
import { SharpImageProcessor } from "./sharp-image-processor";

const actor = { userId: "int-user" };
const ID_PREFIX = "int-";
let counter = 0;

async function picture(width: number, height: number, format: "jpeg" | "png" = "jpeg"): Promise<Uint8Array> {
  const image = sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } } });
  return new Uint8Array(await (format === "jpeg" ? image.jpeg() : image.png()).toBuffer());
}

async function cleanMedia() {
  await prisma.auditLogEntry.deleteMany({ where: { module: "media" } });
  await prisma.media.deleteMany({ where: { id: { startsWith: ID_PREFIX } } });
}

describe("media adapters against PostgreSQL and the disk", () => {
  let directory: string;
  let storage: LocalDiskStorage;
  let usages: InMemoryMediaUsageSource;

  const images = new SharpImageProcessor();
  const repository = new PrismaMediaRepository(prisma);

  function services() {
    const deps = {
      storage,
      images,
      repository,
      transaction: new PrismaMediaTransaction(new PrismaUnitOfWork(prisma), () => audit.log),
      clock: fixedClock(new Date("2026-12-12T10:00:00Z")),
      newId: () => `${ID_PREFIX}${++counter}-${Date.now()}`,
    };
    return {
      upload: new UploadMedia(deps),
      replace: new ReplaceMediaFile(deps),
      update: new UpdateMediaDetails(deps),
      crop: new CropMedia(deps),
      cropSource: new MediaCropSource(deps),
      remove: new DeleteMedia(deps, [usages]),
      library: new MediaLibrary(repository, [usages]),
    };
  }

  beforeEach(async () => {
    await cleanMedia();
    directory = await mkdtemp(join(tmpdir(), "ltdd-media-"));
    storage = new LocalDiskStorage(directory);
    usages = new InMemoryMediaUsageSource();
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  afterAll(async () => {
    await cleanMedia();
    await prisma.$disconnect();
  });

  describe("sharp", () => {
    it("generates WebP files of 480, 768, 1200 and 1920 px and an Open Graph card of 1200 x 630", async () => {
      const { upload } = services();
      const media = await upload.execute({ actor, fileName: "wide.jpg", bytes: await picture(2400, 1800), folder: "products", alt: "Veste" });

      const sizes = Object.fromEntries(media.formats.map((format) => [format.name, [format.width, format.height]]));
      expect(sizes).toEqual({ w480: [480, 360], w768: [768, 576], w1200: [1200, 900], w1920: [1920, 1440], og: [1200, 630] });
      for (const format of media.formats) {
        const stored = await storage.get(`${media.id}/1/${format.name}.webp`);
        const metadata = await sharp(stored ?? new Uint8Array()).metadata();
        expect([metadata.format, metadata.width, metadata.height]).toEqual(["webp", format.width, format.height]);
      }
    });

    it("does not enlarge a small picture", async () => {
      const { upload } = services();
      const media = await upload.execute({ actor, fileName: "small.png", bytes: await picture(300, 200, "png"), folder: "products", alt: "Petit" });

      expect(media.formats.filter((format) => format.name !== "og").map((format) => format.width)).toEqual([300, 300, 300, 300]);
      expect(media.formats.find((format) => format.name === "og")).toMatchObject({ width: 1200, height: 630 });
    });

    it("crops the Open Graph card around the focal point", async () => {
      const { upload, update } = services();
      // Top half white, bottom half black: a square picture is cropped vertically, the card must follow the focal point.
      const half = await sharp({ create: { width: 2000, height: 2000, channels: 3, background: "#fff" } })
        .composite([{ input: { create: { width: 2000, height: 1000, channels: 3, background: "#000" } }, left: 0, top: 1000 }])
        .png()
        .toBuffer();
      const media = await upload.execute({ actor, fileName: "half.png", bytes: new Uint8Array(half), folder: "products", alt: "Moitiés" });

      const brightness = async (revision: number) => (await sharp((await storage.get(`${media.id}/${revision}/og.webp`)) ?? new Uint8Array()).stats()).channels[0]?.mean ?? -1;

      const topCard = await update.execute({ actor, id: media.id, alt: "Moitiés", folder: "products", focal: { x: 50, y: 0 } });
      const topBrightness = await brightness(topCard.revision);
      const bottomCard = await update.execute({ actor, id: media.id, alt: "Moitiés", folder: "products", focal: { x: 50, y: 100 } });
      const bottomBrightness = await brightness(bottomCard.revision);

      expect([topCard.revision, bottomCard.revision]).toEqual([2, 3]);
      expect(topBrightness).toBeGreaterThan(200);
      expect(bottomBrightness).toBeLessThan(50);
      expect(await storage.exists(`${media.id}/2/og.webp`)).toBe(false);
    });

    it("refuses a file that has an image signature but cannot be decoded", async () => {
      const { upload } = services();
      const broken = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);

      await expect(upload.execute({ actor, fileName: "broken.jpg", bytes: broken, folder: "products", alt: "x" })).rejects.toThrow(UnreadableMedia);
      expect(await prisma.media.count({ where: { id: { startsWith: ID_PREFIX } } })).toBe(0);
      expect(await readdir(directory)).toEqual([]);
    });

    it("applies the EXIF orientation to the reported dimensions", async () => {
      const rotated = new Uint8Array(await sharp({ create: { width: 400, height: 200, channels: 3, background: "#123" } }).jpeg().withMetadata({ orientation: 6 }).toBuffer());

      expect(await images.inspect(rotated)).toEqual({ width: 200, height: 400 });
    });
  });

  describe("local disk storage", () => {
    it("writes, reads, checks and removes files", async () => {
      await storage.put("a/1/file.bin", new Uint8Array([1, 2, 3]));

      expect(await storage.exists("a/1/file.bin")).toBe(true);
      expect([...((await storage.get("a/1/file.bin")) ?? [])]).toEqual([1, 2, 3]);

      await storage.remove(["a/1/file.bin", "a/1/missing.bin"]);
      expect(await storage.exists("a/1/file.bin")).toBe(false);
      expect(await storage.get("a/1/file.bin")).toBeNull();
    });

    it("creates a file only when none has its key, even for two writers at the same instant", async () => {
      const results = await Promise.all([storage.create("b/2/original.png", new Uint8Array([1])), storage.create("b/2/original.png", new Uint8Array([2]))]);

      expect(results.filter(Boolean)).toHaveLength(1);
      const winner = results[0] ? 1 : 2;
      expect([...((await storage.get("b/2/original.png")) ?? [])]).toEqual([winner]);
      expect(await storage.create("b/2/original.png", new Uint8Array([3]))).toBe(false);
      await storage.remove(["b/2/original.png"]);
    });

    it("refuses a key that would leave the storage directory", async () => {
      await expect(storage.put("../escape.txt", new Uint8Array([1]))).rejects.toThrow("Invalid storage key");
      await expect(storage.get("../../etc/passwd")).rejects.toThrow("Invalid storage key");
      await expect(storage.put("/absolute.txt", new Uint8Array([1]))).rejects.toThrow("Invalid storage key");
    });
  });

  describe("repository", () => {
    it("[BO-07 §5] uploads, searches by name or alternative text, filters by folder and paginates 25 per page", async () => {
      const { upload, library } = services();
      // The test database also holds the seeded images: every file of this test carries a token to isolate it.
      const token = `pg${Date.now()}`;
      const bytes = await picture(60, 60);
      for (let index = 0; index < 27; index += 1) {
        await upload.execute({ actor, fileName: `${token}-photo-${String(index).padStart(2, "0")}.jpg`, bytes, folder: "products", alt: index === 5 ? `${token} Casquette bleue` : `${token} Photo` });
      }
      await upload.execute({ actor, fileName: `${token}-logo-marque.png`, bytes: await picture(60, 60, "png"), folder: "brand", alt: `${token} Logo` });

      const first = await library.list({ page: 1, folder: "products", search: token });
      const second = await library.list({ page: 2, folder: "products", search: token });

      expect([first.items.length, second.items.length, first.total, first.pageCount]).toEqual([25, 2, 27, 2]);
      expect((await library.list({ page: 1, search: `${token} casquette` })).items.map((item) => item.media.originalName)).toEqual([`${token}-photo-05.jpg`]);
      expect((await library.list({ page: 1, search: `${token.toUpperCase()}-LOGO-MARQUE` })).total).toBe(1);
      expect((await library.list({ page: 1, kind: "image", folder: "brand", search: token })).total).toBe(1);
      expect((await library.list({ page: 1, kind: "svg", search: token })).total).toBe(0);
      expect((await library.list({ page: 1, kind: ["image", "svg"], folder: "brand", search: token })).total).toBe(1);
      expect((await library.list({ page: 1, kind: ["svg", "pdf"], search: token })).total).toBe(0);
    }, 60_000);

    it("[BO-07.9] crops a real picture: files of the area, original kept, crop stored and cancelled", async () => {
      const { upload, crop, cropSource } = services();
      const media = await upload.execute({ actor, fileName: "wide.jpg", bytes: await picture(2400, 1200), folder: "products", alt: "Veste" });
      const original = await storage.get(`${media.id}/1/original.jpg`);

      const cropped = await crop.execute({ actor, id: media.id, revision: 1, crop: { left: 2500, top: 0, width: 5000, height: 10_000 } });

      expect(cropped).toMatchObject({ revision: 2, width: 1200, height: 1200 });
      const largest = await storage.get(`${media.id}/2/w1920.webp`);
      expect(await sharp(Buffer.from(largest as Uint8Array)).metadata()).toMatchObject({ width: 1200, height: 1200, format: "webp" });
      expect(await storage.get(`${media.id}/2/original.jpg`)).toEqual(original);
      expect(await repository.findById(media.id)).toMatchObject({ crop: { left: 2500, top: 0, width: 5000, height: 10_000 }, width: 1200, height: 1200 });
      expect((await cropSource.execute(media.id)).width).toBe(1600);

      const reset = await crop.execute({ actor, id: media.id, revision: 2, crop: null });
      expect(reset).toMatchObject({ revision: 3, crop: null, width: 2400, height: 1200 });
      expect(await repository.findById(media.id)).toMatchObject({ crop: null });
      expect((await prisma.auditLogEntry.findMany({ where: { entityId: media.id }, orderBy: { createdAt: "asc" } })).map((entry) => entry.action)).toEqual(["media.uploaded", "media.cropped", "media.cropReset"]);
    });

    it("keeps the focal point, the formats and the usability of a media", async () => {
      const { upload } = services();
      const withAlt = await upload.execute({ actor, fileName: "a.jpg", bytes: await picture(100, 100), folder: "products", alt: "Veste" });
      const withoutAlt = await upload.execute({ actor, fileName: "b.jpg", bytes: await picture(100, 100), folder: "products" });

      const stored = (await repository.findById(withAlt.id)) as Media;

      expect(stored).toMatchObject({ focal: { x: 50, y: 50 }, mime: "image/jpeg", revision: 1 });
      expect(stored.formats).toHaveLength(5);
      expect((await repository.usabilityOf([withAlt.id, withoutAlt.id, "unknown"])).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
        [
          { id: withAlt.id, hasAlt: true, kind: "image", private: false },
          { id: withoutAlt.id, hasAlt: false, kind: "image", private: false },
        ].sort((a, b) => a.id.localeCompare(b.id)),
      );
    });

    it("[BO-07 §5] tells the kind of a media, so that a logo can be an SVG and never a PDF", async () => {
      const { upload } = services();
      const logo = await upload.execute({
        actor,
        fileName: "logo.svg",
        bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'),
        folder: "brand",
        alt: "Logo",
      });

      expect(await repository.usabilityOf([logo.id])).toEqual([{ id: logo.id, hasAlt: true, kind: "svg", private: false }]);
    });

    it("journals the upload", async () => {
      const { upload } = services();
      const media = await upload.execute({ actor, fileName: "a.jpg", bytes: await picture(100, 100), folder: "products", alt: "Veste" });

      const entry = await prisma.auditLogEntry.findFirstOrThrow({ where: { module: "media", entityId: media.id } });
      expect(entry).toMatchObject({ action: "media.uploaded", userId: actor.userId, entityType: "Media" });
    });

    it("removes the files again when the record cannot be saved", async () => {
      const clash = `${ID_PREFIX}clash`;
      await prisma.media.create({ data: { id: clash, originalName: "x", mime: "image/jpeg", sizeKb: 1 } });
      const failing = new UploadMedia({
        storage,
        images,
        repository,
        transaction: new PrismaMediaTransaction(new PrismaUnitOfWork(prisma), () => audit.log),
        clock: fixedClock(new Date()),
        newId: () => clash,
      });

      await expect(failing.execute({ actor, fileName: "a.jpg", bytes: await picture(100, 100), folder: "products", alt: "x" })).rejects.toThrow();

      expect(await readdir(directory)).toEqual([]);
    });
  });

  describe("replacement and deletion", () => {
    it("replaces the file under the same identifier and removes the previous revision", async () => {
      const { upload, replace } = services();
      const media = await upload.execute({ actor, fileName: "a.jpg", bytes: await picture(1000, 500), folder: "products", alt: "Veste" });

      const replaced = await replace.execute({ actor, id: media.id, fileName: "b.png", bytes: await picture(800, 800, "png") });

      expect(replaced).toMatchObject({ id: media.id, revision: 2, mime: "image/png", width: 800, height: 800, alt: "Veste" });
      expect(await storage.exists(`${media.id}/1/w480.webp`)).toBe(false);
      expect(await storage.exists(`${media.id}/2/w480.webp`)).toBe(true);
      expect((await repository.findById(media.id))?.revision).toBe(2);
    });

    it("[BO-07.6] refuses to delete a used media and deletes an unused one with its files", async () => {
      const { upload, remove } = services();
      const media = await upload.execute({ actor, fileName: "a.jpg", bytes: await picture(100, 100), folder: "products", alt: "Veste" });
      usages.usages.push({ mediaId: media.id, module: "catalog", entityType: "product", entityId: "p", entityName: "Produit", field: "colorImages", href: null });

      await expect(remove.execute({ actor, id: media.id })).rejects.toThrow(MediaInUse);
      expect(await repository.findById(media.id)).not.toBeNull();

      usages.usages.length = 0;
      await remove.execute({ actor, id: media.id });

      expect(await repository.findById(media.id)).toBeNull();
      expect(await storage.exists(`${media.id}/1/w480.webp`)).toBe(false);
    });
  });
});
