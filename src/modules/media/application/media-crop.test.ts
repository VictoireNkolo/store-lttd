import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { FakeImageProcessor, InMemoryMediaRepository, InMemoryMediaTransaction, InMemoryStorage, fakePng } from "../testing/in-memory-media";
import { CropMedia, MediaCropSource, ReplaceMediaFile, UpdateMediaDetails, UploadMedia } from "./media-admin";
import { InvalidCropArea, MediaNotFound, MediaRevisionConflict, UnsupportedMediaType } from "./media-errors";

const actor = { userId: "user-1" };
const half = { left: 2500, top: 0, width: 5000, height: 10_000 };

// The revision the editor shows: the current one of the media.
let shown = new InMemoryMediaRepository();
const rev = (id: string) => shown.items.get(id)?.revision ?? 0;

async function setup() {
  const repository = new InMemoryMediaRepository();
  shown = repository;
  const storage = new InMemoryStorage();
  const images = new FakeImageProcessor();
  const auditLog = new InMemoryAuditLog();
  let counter = 0;
  const deps = { storage, images, repository, transaction: new InMemoryMediaTransaction(repository, auditLog), clock: fixedClock(new Date("2026-12-17T10:00:00Z")), newId: () => `media-${++counter}` };
  const original = fakePng(2000, 1000);
  const media = await new UploadMedia(deps).execute({ actor, fileName: "veste.png", bytes: original, folder: "products", alt: "Veste noire" });
  return { deps, repository, storage, images, auditLog, media, original, crop: new CropMedia(deps) };
}

describe("CropMedia: manual rectangle crop (decision of 17 Dec 2026)", () => {
  it("[BO-07.9] generates every size and the share card from the chosen area, keeps the original, and journals before and after", async () => {
    const { crop, media, storage, images, auditLog, original } = await setup();

    const cropped = await crop.execute({ actor, id: media.id, revision: rev(media.id), crop: half });

    expect(cropped).toMatchObject({ revision: 2, crop: half, width: 1000, height: 1000 });
    // Every size and the share card start from the area, each in its own pipeline (no full-size copy).
    expect(images.areas).toEqual(Array.from({ length: 5 }, () => ({ left: 500, top: 0, width: 1000, height: 1000 })));
    expect(cropped.formats.find((format) => format.name === "w1920")).toMatchObject({ width: 1000, height: 1000 });
    expect(storage.files.get("media-1/2/original.png")).toEqual(original);
    expect([...storage.files.keys()].some((key) => key.startsWith("media-1/1/"))).toBe(false);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "media.cropped", entityId: media.id, before: { crop: null }, after: { crop: half } });
  });

  it("[BO-07.9] refuses a crop drawn on a revision that is no longer the current one, and stores nothing", async () => {
    const { crop, media, storage, auditLog } = await setup();
    const keys = [...storage.files.keys()].sort();

    await expect(crop.execute({ actor, id: media.id, revision: media.revision + 1, crop: half })).rejects.toBeInstanceOf(MediaRevisionConflict);

    expect([...storage.files.keys()].sort()).toEqual(keys);
    expect(auditLog.actions()).toEqual(["media.uploaded"]);
  });

  it("[BO-07.9] a change saved by someone else meanwhile wins: conflict, and the files of the loser are removed", async () => {
    const { crop, media, storage, repository } = await setup();
    const keys = [...storage.files.keys()].sort();
    // Another administrator saves a change of the same media while this crop is being rendered.
    const findById = repository.findById.bind(repository);
    let reads = 0;
    repository.findById = async (id) => {
      reads += 1;
      const found = await findById(id);
      if (reads === 1 && found) repository.items.set(id, { ...found, alt: "Changé ailleurs" });
      return found;
    };
    const updateRevision = repository.updateRevision.bind(repository);
    repository.updateRevision = async (next, expected, actorId) => {
      const stored = repository.items.get(next.id);
      if (stored) repository.items.set(next.id, { ...stored, revision: expected + 5 });
      return updateRevision(next, expected, actorId);
    };

    await expect(crop.execute({ actor, id: media.id, revision: media.revision, crop: half })).rejects.toBeInstanceOf(MediaRevisionConflict);

    expect([...storage.files.keys()].sort()).toEqual(keys);
  });

  it("[BO-07.9] two crops of the same revision at the same instant: one wins, the other writes no file", async () => {
    const { crop, media, storage, repository } = await setup();
    const writes: string[] = [];
    const put = storage.put.bind(storage);
    storage.put = async (key, bytes) => {
      writes.push(key);
      return put(key, bytes);
    };
    const create = storage.create.bind(storage);
    storage.create = async (key, bytes) => {
      const created = await create(key, bytes);
      if (created) writes.push(key);
      return created;
    };
    const other = { left: 0, top: 0, width: 5000, height: 10_000 };

    const results = await Promise.allSettled([
      crop.execute({ actor, id: media.id, revision: media.revision, crop: half }),
      crop.execute({ actor, id: media.id, revision: media.revision, crop: other }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status === "rejected" && rejected.reason).toBeInstanceOf(MediaRevisionConflict);
    // Only the winner wrote the files of the new revision: the published files are its own.
    const saved = repository.items.get(media.id);
    expect(writes).toHaveLength(1 + (saved?.formats.length ?? 0));
    expect([...storage.files.keys()].filter((key) => key.startsWith(`${media.id}/2/`))).toHaveLength(writes.length);
  });

  it("[BO-07.9] details saved on the revision before a crop are refused, and the crop stays", async () => {
    const { crop, deps, media, repository } = await setup();
    const before = repository.items.get(media.id);
    await crop.execute({ actor, id: media.id, revision: rev(media.id), crop: half });
    // The details were read before the crop was saved.
    const findById = repository.findById.bind(repository);
    repository.findById = async (id) => (id === media.id && before ? before : findById(id));

    await expect(new UpdateMediaDetails(deps).execute({ actor, id: media.id, alt: "Autre texte", folder: "products", focal: media.focal })).rejects.toBeInstanceOf(MediaRevisionConflict);

    expect(repository.items.get(media.id)).toMatchObject({ revision: 2, crop: half, alt: "Veste noire" });
  });

  it("[BO-07.9] cancels the crop: the files come from the whole original again", async () => {
    const { crop, media, auditLog } = await setup();
    await crop.execute({ actor, id: media.id, revision: rev(media.id), crop: half });

    const reset = await crop.execute({ actor, id: media.id, revision: rev(media.id), crop: null });

    expect(reset).toMatchObject({ revision: 3, crop: null, width: 2000, height: 1000 });
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "media.cropReset", before: { crop: half }, after: { crop: null } });
  });

  it("[BO-07.9] does nothing when the area does not change", async () => {
    const { crop, media, auditLog } = await setup();
    await crop.execute({ actor, id: media.id, revision: rev(media.id), crop: null });
    expect(auditLog.actions()).toEqual(["media.uploaded"]);
  });

  it("[BO-07.9] refuses an area outside the picture or too small to give a usable image", async () => {
    const { crop, media } = await setup();

    await expect(crop.execute({ actor, id: media.id, revision: rev(media.id), crop: { ...half, left: 6000 } })).rejects.toBeInstanceOf(InvalidCropArea);
    await expect(crop.execute({ actor, id: media.id, revision: rev(media.id), crop: { left: 0, top: 0, width: 10, height: 10 } })).rejects.toBeInstanceOf(InvalidCropArea);
  });

  it("refuses an unknown media, an SVG or a PDF", async () => {
    const { crop, deps } = await setup();
    const svg = await new UploadMedia(deps).execute({ actor, fileName: "logo.svg", bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>'), folder: "brand" });

    await expect(crop.execute({ actor, id: "nope", revision: 1, crop: half })).rejects.toBeInstanceOf(MediaNotFound);
    await expect(crop.execute({ actor, id: svg.id, revision: svg.revision, crop: half })).rejects.toBeInstanceOf(UnsupportedMediaType);
  });

  it("[BO-07.9] moving the focal point keeps the crop; replacing the file cancels it", async () => {
    const { crop, media, deps, images } = await setup();
    await crop.execute({ actor, id: media.id, revision: rev(media.id), crop: half });

    const moved = await new UpdateMediaDetails(deps).execute({ actor, id: media.id, alt: "Veste noire", folder: "products", focal: { x: 20, y: 30 } });
    expect(moved.crop).toEqual(half);
    expect(images.areas).toHaveLength(10);

    const replaced = await new ReplaceMediaFile(deps).execute({ actor, id: media.id, fileName: "autre.png", bytes: fakePng(800, 600) });
    expect(replaced).toMatchObject({ crop: null, width: 800, height: 600 });
  });

  it("[BO-07.9] gives the whole original, reduced, to draw the area on", async () => {
    const { deps, media } = await setup();

    const source = await new MediaCropSource(deps).execute(media.id);

    expect(source.width).toBe(1600);
    await expect(new MediaCropSource(deps).execute("nope")).rejects.toBeInstanceOf(MediaNotFound);
  });

  it("[BO-07.9] renders the reduced original once per revision", async () => {
    const { deps, media, images } = await setup();
    const source = new MediaCropSource(deps);
    const rendered: number[] = [];
    const resize = images.resizeToWebp.bind(images);
    images.resizeToWebp = async (bytes, width) => {
      rendered.push(width);
      return resize(bytes, width);
    };

    await source.execute(media.id);
    await source.execute(media.id);

    expect(rendered).toEqual([1600]);
  });

  it("[BO-07.9] never gives a document of a private folder (consent PDF): not found", async () => {
    const { deps } = await setup();
    const consent = await new UploadMedia(deps).execute({ actor, fileName: "accord.pdf", bytes: new TextEncoder().encode("%PDF-1.4 signed"), folder: "consents" });

    await expect(new MediaCropSource(deps).execute(consent.id)).rejects.toBeInstanceOf(MediaNotFound);
  });
});
