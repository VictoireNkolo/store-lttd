import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import {
  FakeImageProcessor,
  InMemoryMediaRepository,
  InMemoryMediaTransaction,
  InMemoryMediaUsageSource,
  InMemoryStorage,
  fakePng,
} from "../testing/in-memory-media";
import { DeleteMedia, ReplaceMediaFile, UpdateMediaDetails, UploadMedia } from "./media-admin";
import { MediaLibrary } from "./media-library";
import {
  InvalidFocalPoint,
  MediaAltRequired,
  MediaInUse,
  MediaNotFound,
  MediaTooLarge,
  ReplacementKindMismatch,
  UnsafeSvg,
  UnsupportedMediaType,
} from "./media-errors";
import { MAX_UPLOAD_BYTES } from "./upload-policy";

const actor = { userId: "user-1" };
const text = (value: string) => new TextEncoder().encode(value);
const svg = text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 10"><script>alert(1)</script><path d="M0"/></svg>');

function setup(usages: InMemoryMediaUsageSource = new InMemoryMediaUsageSource()) {
  const repository = new InMemoryMediaRepository();
  const storage = new InMemoryStorage();
  const images = new FakeImageProcessor();
  const auditLog = new InMemoryAuditLog();
  let counter = 0;
  const deps = {
    storage,
    images,
    repository,
    transaction: new InMemoryMediaTransaction(repository, auditLog),
    clock: fixedClock(new Date("2026-12-12T10:00:00Z")),
    newId: () => `media-${++counter}`,
  };
  return {
    repository,
    storage,
    images,
    auditLog,
    upload: new UploadMedia(deps),
    replace: new ReplaceMediaFile(deps),
    update: new UpdateMediaDetails(deps),
    remove: new DeleteMedia(deps, [usages]),
    library: new MediaLibrary(repository, [usages]),
  };
}

describe("UploadMedia", () => {
  let context: ReturnType<typeof setup>;
  beforeEach(() => {
    context = setup();
  });

  it("stores the original and the generated sizes under server-chosen keys, and records the media", async () => {
    const media = await context.upload.execute({ actor, fileName: "../../Photo Été.PNG", bytes: fakePng(2000, 1000), folder: "products", alt: " Veste noire " });

    expect(media).toMatchObject({ id: "media-1", revision: 1, originalName: "Photo Été.PNG", mime: "image/png", width: 2000, height: 1000, alt: "Veste noire" });
    expect(media.formats.map((format) => format.name)).toEqual(["w480", "w768", "w1200", "w1920", "og"]);
    expect([...context.storage.files.keys()].sort()).toEqual(
      ["media-1/1/original.png", "media-1/1/w480.webp", "media-1/1/w768.webp", "media-1/1/w1200.webp", "media-1/1/w1920.webp", "media-1/1/og.webp"].sort(),
    );
    expect(context.repository.items.get("media-1")).toEqual(media);
    expect(context.auditLog.actions()).toEqual(["media.uploaded"]);
  });

  it("renders the Open Graph card at 1200 x 630 around the focal point", async () => {
    const media = await context.upload.execute({ actor, fileName: "a.png", bytes: fakePng(3000, 3000), folder: "products" });

    expect(media.formats.find((format) => format.name === "og")).toMatchObject({ width: 1200, height: 630 });
    expect(context.images.covers).toEqual([{ width: 1200, height: 630, focal: { x: 50, y: 50 } }]);
  });

  it("[BO-07.6] refuses a file over 5 MB and stores nothing", async () => {
    const big = fakePng(10, 10, MAX_UPLOAD_BYTES + 1);

    await expect(context.upload.execute({ actor, fileName: "big.png", bytes: big, folder: "products" })).rejects.toThrow(MediaTooLarge);

    expect(context.storage.files.size).toBe(0);
    expect(context.repository.items.size).toBe(0);
  });

  it("[BO-07.6] refuses a type that is not allowed, even named .jpg", async () => {
    await expect(context.upload.execute({ actor, fileName: "virus.jpg", bytes: text("MZ\u0090 exe"), folder: "products" })).rejects.toThrow(UnsupportedMediaType);
    expect(context.storage.files.size).toBe(0);
  });

  it("sanitizes an SVG before storing it and keeps no generated size", async () => {
    const media = await context.upload.execute({ actor, fileName: "logo.svg", bytes: svg, folder: "brand", alt: "Logo" });

    const stored = new TextDecoder().decode(context.storage.files.get("media-1/1/original.svg"));
    expect(stored).not.toContain("script");
    expect(stored).toContain("<path");
    expect(media).toMatchObject({ mime: "image/svg+xml", width: 30, height: 10, formats: [] });
  });

  it("refuses an SVG that cannot be sanitized", async () => {
    await expect(context.upload.execute({ actor, fileName: "x.svg", bytes: text("<svg><g></svg>"), folder: "brand" })).rejects.toThrow(UnsafeSvg);
    expect(context.storage.files.size).toBe(0);
  });

  it("accepts a PDF in the other folder", async () => {
    const media = await context.upload.execute({ actor, fileName: "attestation.pdf", bytes: text("%PDF-1.4 body"), folder: "other", alt: "Attestation" });

    expect(media).toMatchObject({ mime: "application/pdf", width: null, formats: [] });
    expect(context.storage.files.has("media-1/1/original.pdf")).toBe(true);
  });

  it("allows an upload without alternative text: the media then cannot be used until it has one", async () => {
    const media = await context.upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products" });

    expect(media.alt).toBe("");
    expect(await context.repository.usabilityOf([media.id])).toEqual([{ id: media.id, hasAlt: false, kind: "image", private: false }]);
  });
});

describe("UpdateMediaDetails", () => {
  it("[BO-07 §5] requires the alternative text", async () => {
    const { upload, update } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "Veste" });

    await expect(update.execute({ actor, id: media.id, alt: "   ", folder: "products", focal: { x: 50, y: 50 } })).rejects.toThrow(MediaAltRequired);
  });

  it("rejects a focal point outside the picture", async () => {
    const { upload, update } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "Veste" });

    await expect(update.execute({ actor, id: media.id, alt: "Veste", folder: "products", focal: { x: 101, y: 50 } })).rejects.toThrow(InvalidFocalPoint);
    await expect(update.execute({ actor, id: media.id, alt: "Veste", folder: "products", focal: { x: 50, y: -1 } })).rejects.toThrow(InvalidFocalPoint);
  });

  it("changes the alternative text and the folder without touching the files, and journals before and after", async () => {
    const { upload, update, storage, auditLog } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "Veste" });
    const files = [...storage.files.keys()].sort();

    const updated = await update.execute({ actor, id: media.id, alt: "Veste noire", folder: "series", focal: { x: 50, y: 50 } });

    expect(updated).toMatchObject({ alt: "Veste noire", folder: "series", revision: 1 });
    expect([...storage.files.keys()].sort()).toEqual(files);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "media.updated", before: { alt: "Veste" }, after: { alt: "Veste noire", folder: "series" } });
  });

  it("renders the Open Graph card again around the new focal point, as a new revision", async () => {
    const { upload, update, storage, images } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(3000, 2000), folder: "products", alt: "Veste" });

    const updated = await update.execute({ actor, id: media.id, alt: "Veste", folder: "products", focal: { x: 20, y: 80 } });

    expect(updated.revision).toBe(2);
    expect(images.covers.at(-1)).toEqual({ width: 1200, height: 630, focal: { x: 20, y: 80 } });
    expect(storage.files.has("media-1/2/og.webp")).toBe(true);
    expect(storage.files.has("media-1/1/og.webp")).toBe(false);
  });

  it("refuses a folder that does not accept the kind of the file", async () => {
    const { upload, update } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "other", alt: "x" });
    const pdf = await upload.execute({ actor, fileName: "a.pdf", bytes: text("%PDF-1.4"), folder: "other", alt: "x" });

    await expect(update.execute({ actor, id: pdf.id, alt: "x", folder: "products", focal: { x: 50, y: 50 } })).rejects.toThrow();
    await expect(update.execute({ actor, id: media.id, alt: "x", folder: "products", focal: { x: 50, y: 50 } })).resolves.toBeDefined();
  });

  it("fails on an unknown media", async () => {
    await expect(setup().update.execute({ actor, id: "nope", alt: "x", folder: "other", focal: { x: 50, y: 50 } })).rejects.toThrow(MediaNotFound);
  });
});

describe("ReplaceMediaFile", () => {
  it("keeps the identifier, the alternative text and the focal point, and moves to a new revision", async () => {
    const { upload, replace, storage, repository } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(1000, 1000), folder: "products", alt: "Veste" });

    const replaced = await replace.execute({ actor, id: media.id, fileName: "b.png", bytes: fakePng(2000, 1500) });

    expect(replaced).toMatchObject({ id: media.id, revision: 2, alt: "Veste", width: 2000, height: 1500, originalName: "b.png" });
    expect(repository.items.get(media.id)?.revision).toBe(2);
    expect([...storage.files.keys()].every((key) => key.startsWith("media-1/2/"))).toBe(true);
  });

  it("refuses a file of another kind", async () => {
    const { upload, replace } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "other", alt: "x" });

    await expect(replace.execute({ actor, id: media.id, fileName: "a.pdf", bytes: text("%PDF-1.4") })).rejects.toThrow(ReplacementKindMismatch);
  });

  it("[BO-07.6] applies the size limit too", async () => {
    const { upload, replace } = setup();
    const media = await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "x" });

    await expect(replace.execute({ actor, id: media.id, fileName: "b.png", bytes: fakePng(10, 10, MAX_UPLOAD_BYTES + 1) })).rejects.toThrow(MediaTooLarge);
  });
});

describe("DeleteMedia", () => {
  const usage = { mediaId: "media-1", module: "catalog", entityType: "product", entityId: "p1", entityName: "T-shirt Main du Temps", field: "colorImages", href: "/admin/produits/p1" };

  it("[BO-07.6] refuses to delete a media that is used, and lists its uses", async () => {
    const { upload, remove, repository, storage } = setup(new InMemoryMediaUsageSource([usage]));
    await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "x" });

    const failure = await remove.execute({ actor, id: "media-1" }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(MediaInUse);
    expect((failure as MediaInUse).usages).toEqual([usage]);
    expect(repository.items.has("media-1")).toBe(true);
    expect(storage.files.size).toBeGreaterThan(0);
  });

  it("deletes an unused media with its files and journals the deletion", async () => {
    const { upload, remove, repository, storage, auditLog } = setup();
    await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "x" });

    await remove.execute({ actor, id: "media-1" });

    expect(repository.items.size).toBe(0);
    expect(storage.files.size).toBe(0);
    expect(auditLog.actions()).toEqual(["media.uploaded", "media.deleted"]);
    // [M1] Read through the locking read: a concurrent attachment waits for the deletion, then finds no media.
    expect(repository.lockedIds).toEqual(["media-1"]);
  });

  it("fails on an unknown media", async () => {
    await expect(setup().remove.execute({ actor, id: "nope" })).rejects.toThrow(MediaNotFound);
  });
});

describe("MediaLibrary", () => {
  it("lists with the number of uses of each media and gives the uses of one media", async () => {
    const usages = new InMemoryMediaUsageSource([
      { mediaId: "media-1", module: "catalog", entityType: "product", entityId: "p1", entityName: "A", field: "colorImages", href: null },
      { mediaId: "media-1", module: "catalog", entityType: "brand", entityId: "b1", entityName: "B", field: "logoDark", href: null },
    ]);
    const { upload, library } = setup(usages);
    await upload.execute({ actor, fileName: "a.png", bytes: fakePng(10, 10), folder: "products", alt: "x" });
    await upload.execute({ actor, fileName: "b.png", bytes: fakePng(10, 10), folder: "products", alt: "y" });

    const page = await library.list({ page: 1 });

    expect(Object.fromEntries(page.items.map((item) => [item.media.id, item.usageCount]))).toEqual({ "media-1": 2, "media-2": 0 });
    expect((await library.detail("media-1")).usages).toHaveLength(2);
    await expect(library.detail("nope")).rejects.toThrow(MediaNotFound);
  });

  it("filters by folder, kind and search, 25 per page", async () => {
    const { upload, library } = setup();
    for (let index = 0; index < 27; index += 1) {
      await upload.execute({ actor, fileName: `photo-${index}.png`, bytes: fakePng(10, 10), folder: "products", alt: index === 3 ? "Casquette bleue" : "Photo" });
    }
    await upload.execute({ actor, fileName: "logo.svg", bytes: svg, folder: "brand", alt: "Logo" });

    expect((await library.list({ page: 1 })).items).toHaveLength(25);
    expect((await library.list({ page: 2 })).items).toHaveLength(3);
    expect((await library.list({ page: 1, folder: "brand" })).total).toBe(1);
    expect((await library.list({ page: 1, kind: "svg" })).total).toBe(1);
    expect((await library.list({ page: 1, kind: ["image", "svg"] })).total).toBe(28);
    expect((await library.list({ page: 1, kind: ["pdf"] })).total).toBe(0);
    expect((await library.list({ page: 1, search: "casquette" })).total).toBe(1);
    expect((await library.list({ page: 1, search: "photo-1" })).total).toBe(11);
  });
});
