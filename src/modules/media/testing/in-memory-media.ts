import type { PixelArea } from "../application/crop-area";
import type { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { isPrivateFolder, kindOf, type Media } from "../application/media";
import { UnreadableMedia } from "../application/media-errors";
import type { ImageProcessor, RenderedImage } from "../ports/image-processor";
import type { MediaLifecycle, MediaLifecycleState } from "../ports/media-lifecycle";
import type { MediaReader, UsableMedia } from "../ports/media-reader";
import { MEDIA_PAGE_SIZE, type MediaListFilter, type MediaPage, type MediaRepository, type MediaTransaction } from "../ports/media-repository";
import type { MediaUsage, MediaUsageSource } from "../ports/media-usage-source";
import type { Storage } from "../ports/storage";

export class InMemoryMediaRepository implements MediaRepository, MediaReader {
  readonly items = new Map<string, Media>();
  // Clean-up state of each media (InMemoryMediaLifecycle), restarted by reserveForAttachment like the real adapter.
  readonly lifecycle = new Map<string, { seenUsed: boolean; orphanedSince: Date | null }>();
  // Rows read through the locking read of a deletion.
  readonly lockedIds: string[] = [];

  async findById(id: string) {
    return this.items.get(id) ?? null;
  }

  async findForDeletion(id: string) {
    this.lockedIds.push(id);
    return this.findById(id);
  }

  async findByIds(ids: string[]) {
    return ids.flatMap((id) => this.items.get(id) ?? []);
  }

  async list(filter: MediaListFilter): Promise<MediaPage> {
    const search = filter.search?.toLowerCase();
    const matching = [...this.items.values()]
      .filter((media) => (filter.folder ? media.folder === filter.folder : true))
      .filter((media) => !isPrivateFolder(media.folder))
      .filter((media) => !filter.kind || [filter.kind].flat().includes(kindOf(media)))
      .filter((media) => !search || media.originalName.toLowerCase().includes(search) || media.alt.toLowerCase().includes(search))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id));
    const start = (filter.page - 1) * MEDIA_PAGE_SIZE;
    return {
      items: matching.slice(start, start + MEDIA_PAGE_SIZE),
      total: matching.length,
      page: filter.page,
      pageCount: Math.max(1, Math.ceil(matching.length / MEDIA_PAGE_SIZE)),
    };
  }

  async insert(media: Media) {
    this.items.set(media.id, media);
  }

  async update(media: Media, _actorId?: string | null) {
    this.items.set(media.id, media);
  }

  async updateRevision(media: Media, expectedRevision: number, _actorId?: string | null) {
    if (this.items.get(media.id)?.revision !== expectedRevision) return false;
    this.items.set(media.id, media);
    return true;
  }

  async delete(id: string) {
    this.items.delete(id);
  }

  async reserveForAttachment(ids: string[]): Promise<void> {
    for (const id of ids) {
      const state = this.lifecycle.get(id);
      if (this.items.has(id) && state) state.orphanedSince = null;
    }
  }

  async usabilityOf(ids: string[]): Promise<UsableMedia[]> {
    return ids.flatMap((id) => {
      const media = this.items.get(id);
      return media ? [{ id, hasAlt: media.alt.trim() !== "", kind: kindOf(media), private: isPrivateFolder(media.folder) }] : [];
    });
  }
}

export class InMemoryStorage implements Storage {
  readonly files = new Map<string, Uint8Array>();

  async put(key: string, bytes: Uint8Array) {
    this.files.set(key, bytes);
  }

  async create(key: string, bytes: Uint8Array) {
    if (this.files.has(key)) return false;
    this.files.set(key, bytes);
    return true;
  }

  async get(key: string) {
    return this.files.get(key) ?? null;
  }

  async exists(key: string) {
    return this.files.has(key);
  }

  async remove(keys: string[]) {
    for (const key of keys) this.files.delete(key);
  }
}

// Two directories behind one port, split on the prefix of the private folders (the real one is RoutedStorage).
export class InMemoryRoutedStorage implements Storage {
  constructor(
    readonly publicStorage: InMemoryStorage,
    readonly privateStorage: InMemoryStorage,
  ) {}

  private route(key: string): [InMemoryStorage, string] {
    return key.startsWith("private/") ? [this.privateStorage, key.slice("private/".length)] : [this.publicStorage, key];
  }

  async put(key: string, bytes: Uint8Array) {
    const [storage, path] = this.route(key);
    await storage.put(path, bytes);
  }

  async create(key: string, bytes: Uint8Array) {
    const [storage, path] = this.route(key);
    return storage.create(path, bytes);
  }

  async get(key: string) {
    const [storage, path] = this.route(key);
    return storage.get(path);
  }

  async exists(key: string) {
    const [storage, path] = this.route(key);
    return storage.exists(path);
  }

  async remove(keys: string[]) {
    for (const key of keys) {
      const [storage, path] = this.route(key);
      await storage.remove([path]);
    }
  }
}

// Stands for sharp: reads the dimensions from a PNG header, "renders" a few bytes of the requested size.
export class FakeImageProcessor implements ImageProcessor {
  readonly covers: { width: number; height: number; focal: { x: number; y: number } }[] = [];
  // Crop area of each rendering made from a crop.
  readonly areas: PixelArea[] = [];

  async inspect(bytes: Uint8Array) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 24 || bytes[0] !== 0x89) throw new UnreadableMedia();
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }

  private async source(bytes: Uint8Array, area?: PixelArea | null) {
    const whole = await this.inspect(bytes);
    if (!area) return whole;
    this.areas.push(area);
    return { width: area.width, height: area.height };
  }

  async resizeToWebp(bytes: Uint8Array, width: number, area?: PixelArea | null): Promise<RenderedImage> {
    const source = await this.source(bytes, area);
    const outputWidth = Math.min(width, source.width);
    return { bytes: new Uint8Array([1, 2, 3]), width: outputWidth, height: Math.round((source.height * outputWidth) / source.width) };
  }

  async coverToWebp(bytes: Uint8Array, size: { width: number; height: number }, focal: { x: number; y: number }, area?: PixelArea | null): Promise<RenderedImage> {
    await this.source(bytes, area);
    this.covers.push({ ...size, focal });
    return { bytes: new Uint8Array([4, 5, 6]), ...size };
  }

  async coverToJpeg(bytes: Uint8Array, size: { width: number; height: number }, focal: { x: number; y: number }, area?: PixelArea | null): Promise<RenderedImage> {
    await this.source(bytes, area);
    this.covers.push({ ...size, focal });
    return { bytes: new Uint8Array([7, 8, 9]), ...size };
  }
}

export class InMemoryMediaTransaction implements MediaTransaction {
  constructor(
    readonly media: InMemoryMediaRepository,
    readonly auditLog: InMemoryAuditLog,
  ) {}

  run<T>(work: (context: { media: MediaRepository; auditLog: InMemoryAuditLog }) => Promise<T>): Promise<T> {
    return work({ media: this.media, auditLog: this.auditLog });
  }
}

export class InMemoryMediaUsageSource implements MediaUsageSource {
  constructor(readonly usages: MediaUsage[] = []) {}

  async usagesOf(mediaIds: string[]) {
    return this.usages.filter((usage) => mediaIds.includes(usage.mediaId));
  }
}

// A PNG header followed by padding: enough for the fake processor and for the signature check.
export function fakePng(width: number, height: number, size = 64): Uint8Array {
  const bytes = new Uint8Array(Math.max(size, 33));
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

export class InMemoryMediaLifecycle implements MediaLifecycle {
  constructor(private readonly media: InMemoryMediaRepository) {}

  get states() {
    return this.media.lifecycle;
  }

  async page(afterId: string | null, limit: number): Promise<MediaLifecycleState[]> {
    return [...this.media.items.keys()]
      .sort()
      .filter((id) => afterId === null || id > afterId)
      .slice(0, limit)
      .map((id) => ({ id, seenUsed: false, orphanedSince: null, ...this.states.get(id) }));
  }

  async markUsed(ids: string[]): Promise<void> {
    for (const id of ids) this.states.set(id, { seenUsed: true, orphanedSince: null });
  }

  async markOrphaned(ids: string[], at: Date): Promise<void> {
    for (const id of ids) {
      const current = this.states.get(id) ?? { seenUsed: false, orphanedSince: null };
      this.states.set(id, { ...current, orphanedSince: current.orphanedSince ?? at });
    }
  }
}
