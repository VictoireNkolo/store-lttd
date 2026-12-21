import type { Clock } from "@/shared/kernel/clock";
import type { ImageProcessor, RenderedImage } from "../ports/image-processor";
import type { MediaRepository, MediaTransaction } from "../ports/media-repository";
import type { MediaUsage, MediaUsageSource } from "../ports/media-usage-source";
import type { Storage } from "../ports/storage";
import { buildMediaFiles, type BuiltMedia } from "./media-files-builder";
import { detectFileType } from "./file-signature";
import { isValidCropArea, sameCrop, type CropArea } from "./crop-area";
import {
  InvalidCropArea,
  InvalidFocalPoint,
  MediaAltRequired,
  MediaRevisionConflict,
  MediaInUse,
  MediaNotFound,
  ReplacementKindMismatch,
  UnreadableMedia,
  UnsupportedMediaType,
  UnsupportedMediaTypeForFolder,
} from "./media-errors";
import { originalFileNameOf, storageKey, storageKeysOf } from "./media-files";
import { MAX_ALT_LENGTH, isPrivateFolder, kindOf, type FocalPoint, type Media, type MediaFolder, type PublicMediaFolder } from "./media";
import { allowedKinds, checkUpload, displayName } from "./upload-policy";

type Actor = { userId: string };

type Dependencies = {
  storage: Storage;
  images: ImageProcessor;
  transaction: MediaTransaction;
  repository: MediaRepository;
  clock: Clock;
  newId: () => string;
};

const AUDIT_MODULE = "media";

function normalizeAlt(alt: string): string {
  return alt.trim().slice(0, MAX_ALT_LENGTH);
}

function assertFocalPoint(focal: FocalPoint): void {
  const valid = (value: number) => Number.isInteger(value) && value >= 0 && value <= 100;
  if (!valid(focal.x) || !valid(focal.y)) throw new InvalidFocalPoint();
}

function describe(media: Media) {
  return { name: media.originalName, folder: media.folder, mime: media.mime, sizeKb: media.sizeKb, alt: media.alt, focal: media.focal, crop: media.crop };
}

// Files are written outside any database transaction; they are removed again if the record cannot be saved.
// `claimed`: the first file (the original) was already written by the caller, which owns the revision.
async function storeFiles(deps: Dependencies, media: Pick<Media, "id" | "revision" | "folder">, built: BuiltMedia, claimed = false): Promise<string[]> {
  const keys = built.files.map((file) => storageKey(media.id, media.revision, file.fileName, media.folder));
  try {
    for (const [index, file] of built.files.entries()) if (!(claimed && index === 0)) await deps.storage.put(keys[index] ?? "", file.bytes);
  } catch (error) {
    await deps.storage.remove(keys);
    throw error;
  }
  return keys;
}

export class UploadMedia {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; fileName: string; bytes: Uint8Array; folder: MediaFolder; alt?: string }): Promise<Media> {
    const { deps } = this;
    const detected = checkUpload(input.bytes, input.folder);
    const focal = { x: 50, y: 50 };
    const built = await buildMediaFiles(deps.images, detected, input.bytes, focal);

    const id = deps.newId();
    const now = deps.clock.now();
    const media: Media = {
      id,
      revision: 1,
      originalName: displayName(input.fileName),
      folder: input.folder,
      mime: built.mime,
      sizeKb: Math.max(1, Math.round(input.bytes.length / 1024)),
      width: built.width,
      height: built.height,
      alt: normalizeAlt(input.alt ?? ""),
      focal,
      crop: null,
      formats: built.formats,
      createdAt: now,
      updatedAt: now,
    };

    const keys = await storeFiles(deps, media, built);
    try {
      await deps.transaction.run(async ({ media: repository, auditLog }) => {
        await repository.insert(media, input.actor.userId);
        await auditLog.record({ userId: input.actor.userId, action: "media.uploaded", module: AUDIT_MODULE, entityType: "Media", entityId: id, after: describe(media) });
      });
    } catch (error) {
      await deps.storage.remove(keys);
      throw error;
    }
    return media;
  }
}

export class ReplaceMediaFile {
  constructor(private readonly deps: Dependencies) {}

  // Same identifier, new revision: every reference to the media keeps working (BO-07 §5).
  async execute(input: { actor: Actor; id: string; fileName: string; bytes: Uint8Array }): Promise<Media> {
    const { deps } = this;
    const current = await deps.repository.findById(input.id);
    if (!current || isPrivateFolder(current.folder)) throw new MediaNotFound();

    const detected = checkUpload(input.bytes, current.folder);
    if (detected.kind !== kindOf(current)) throw new ReplacementKindMismatch();
    // A new picture: an area chosen on the previous one would not mean anything.
    const built = await buildMediaFiles(deps.images, detected, input.bytes, current.focal);

    const next: Media = {
      ...current,
      crop: null,
      revision: current.revision + 1,
      originalName: displayName(input.fileName),
      mime: built.mime,
      sizeKb: Math.max(1, Math.round(input.bytes.length / 1024)),
      width: built.width,
      height: built.height,
      formats: built.formats,
      updatedAt: deps.clock.now(),
    };
    return commitRevision(deps, input.actor, current, next, built, "media.file_replaced");
  }
}

export class UpdateMediaDetails {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; id: string; alt: string; folder: PublicMediaFolder; focal: FocalPoint }): Promise<Media> {
    const { deps } = this;
    const alt = normalizeAlt(input.alt);
    if (alt === "") throw new MediaAltRequired();
    assertFocalPoint(input.focal);

    const current = await deps.repository.findById(input.id);
    if (!current || isPrivateFolder(current.folder)) throw new MediaNotFound();
    if (!allowedKinds(input.folder).includes(kindOf(current))) throw new UnsupportedMediaTypeForFolder(input.folder);

    const focalMoved = current.focal.x !== input.focal.x || current.focal.y !== input.focal.y;
    const next: Media = { ...current, alt, folder: input.folder, focal: input.focal, updatedAt: deps.clock.now() };

    if (focalMoved && kindOf(current) === "image") {
      // The Open Graph card is cropped around the focal point: it is rendered again, as a new revision.
      const { original, detected } = await readOriginal(deps, current);
      const built = await buildMediaFiles(deps.images, detected, original, input.focal, current.crop);
      return commitRevision(deps, input.actor, current, { ...next, revision: current.revision + 1, formats: built.formats }, built, "media.updated");
    }

    await deps.transaction.run(async ({ media: repository, auditLog }) => {
      // Only on the revision read: a crop or a replacement saved meanwhile is never overwritten with stale files.
      if (!(await repository.updateRevision(next, current.revision, input.actor.userId))) throw new MediaRevisionConflict();
      await auditLog.record({
        userId: input.actor.userId,
        action: "media.updated",
        module: AUDIT_MODULE,
        entityType: "Media",
        entityId: current.id,
        before: describe(current),
        after: describe(next),
      });
    });
    return next;
  }
}

async function readOriginal(deps: Dependencies, media: Media) {
  const original = await deps.storage.get(storageKey(media.id, media.revision, originalFileNameOf(media), media.folder));
  const detected = original ? detectFileType(original) : null;
  if (!original || !detected) throw new UnreadableMedia();
  return { original, detected };
}

// Manual rectangle crop (decision of 17 Dec 2026): a new revision whose files come from the area; null cancels it.
export class CropMedia {
  constructor(private readonly deps: Dependencies) {}

  // `revision`: the one the area was drawn on; another one means the picture changed meanwhile.
  async execute(input: { actor: Actor; id: string; revision: number; crop: CropArea | null }): Promise<Media> {
    const { deps } = this;
    if (input.crop && !isValidCropArea(input.crop)) throw new InvalidCropArea();
    const current = await croppableMedia(deps, input.id);
    if (current.revision !== input.revision) throw new MediaRevisionConflict();
    if (sameCrop(current.crop, input.crop)) return current;

    const { original, detected } = await readOriginal(deps, current);
    const built = await buildMediaFiles(deps.images, detected, original, current.focal, input.crop);
    const next: Media = { ...current, crop: input.crop, revision: current.revision + 1, width: built.width, height: built.height, formats: built.formats, updatedAt: deps.clock.now() };
    return commitRevision(deps, input.actor, current, next, built, input.crop ? "media.cropped" : "media.cropReset");
  }
}

// The whole original, reduced: the picture the area is drawn on in the administration (raster originals are never served).
export const CROP_SOURCE_WIDTH = 1600;

// A few recent renderings are kept in memory, by media and revision: the editor asks again at each visit.
const CROP_SOURCE_CACHE_SIZE = 20;

export class MediaCropSource {
  private readonly cache = new Map<string, RenderedImage>();

  constructor(private readonly deps: Pick<Dependencies, "repository" | "storage" | "images">) {}

  async execute(id: string): Promise<RenderedImage> {
    const media = await croppableMedia(this.deps, id);
    const key = `${media.id}:${media.revision}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const { original } = await readOriginal(this.deps as Dependencies, media);
    const rendered = await this.deps.images.resizeToWebp(original, CROP_SOURCE_WIDTH);
    this.cache.set(key, rendered);
    if (this.cache.size > CROP_SOURCE_CACHE_SIZE) this.cache.delete(this.cache.keys().next().value as string);
    return rendered;
  }
}

async function croppableMedia(deps: Pick<Dependencies, "repository">, id: string): Promise<Media> {
  const media = await deps.repository.findById(id);
  if (!media || isPrivateFolder(media.folder)) throw new MediaNotFound();
  if (kindOf(media) !== "image") throw new UnsupportedMediaType();
  return media;
}

// The files of the new revision are written first (no I/O in a transaction), then the record moves to it only if no one
// saved another revision meanwhile. The keys of a revision belong to the attempt that creates its original first: a
// concurrent attempt on the same revision stops there and writes nothing, so the published files are the winner's.
async function commitRevision(deps: Dependencies, actor: Actor, current: Media, next: Media, built: BuiltMedia, action: string): Promise<Media> {
  const [original] = built.files;
  if (!original || !(await deps.storage.create(storageKey(next.id, next.revision, original.fileName, next.folder), original.bytes))) throw new MediaRevisionConflict();
  const newKeys = await storeFiles(deps, next, built, true);
  try {
    await deps.transaction.run(async ({ media: repository, auditLog }) => {
      if (!(await repository.updateRevision(next, current.revision, actor.userId))) throw new MediaRevisionConflict();
      await auditLog.record({ userId: actor.userId, action, module: AUDIT_MODULE, entityType: "Media", entityId: next.id, before: describe(current), after: describe(next) });
    });
  } catch (error) {
    // These keys are this attempt's alone: no other attempt could have written under them.
    await deps.storage.remove(newKeys);
    throw error;
  }
  await deps.storage.remove(storageKeysOf(current));
  return next;
}

export class DeleteMedia {
  constructor(
    private readonly deps: Dependencies,
    private readonly usageSources: MediaUsageSource[],
  ) {}

  // A media that is used cannot be deleted: the error carries the list of its uses (BO-07.6).
  async execute(input: { actor: Actor; id: string }): Promise<void> {
    const { deps } = this;
    const media = await deps.transaction.run(async ({ media: repository, auditLog }) => {
      const found = await repository.findForDeletion(input.id);
      if (!found || isPrivateFolder(found.folder)) throw new MediaNotFound();
      const usages = await collectUsages(this.usageSources, [found.id]);
      if (usages.length > 0) throw new MediaInUse(usages);

      await repository.delete(found.id);
      await auditLog.record({ userId: input.actor.userId, action: "media.deleted", module: AUDIT_MODULE, entityType: "Media", entityId: found.id, before: describe(found) });
      return found;
    });
    await deps.storage.remove(storageKeysOf(media));
  }
}

export async function collectUsages(sources: MediaUsageSource[], mediaIds: string[]): Promise<MediaUsage[]> {
  if (mediaIds.length === 0) return [];
  return (await Promise.all(sources.map((source) => source.usagesOf(mediaIds)))).flat();
}
