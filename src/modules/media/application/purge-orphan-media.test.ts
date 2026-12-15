import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryMediaRepository, InMemoryMediaTransaction, InMemoryMediaUsageSource, InMemoryStorage } from "../testing/in-memory-media";
import type { Media } from "./media";
import { storageKeysOf } from "./media-files";
import { PurgeOrphanMedia } from "./purge-orphan-media";

const NOW = new Date("2026-12-15T03:00:00Z");

function aMedia(id: string, createdAt: string): Media {
  return {
    id,
    revision: 1,
    originalName: `${id}.png`,
    folder: "products",
    mime: "image/png",
    sizeKb: 10,
    width: 100,
    height: 100,
    alt: "Alt",
    focal: { x: 50, y: 50 },
    formats: [{ name: "w480", width: 480, height: 480, mime: "image/webp" }],
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
  };
}

async function setUp(medias: Media[], usedIds: string[] = []) {
  const repository = new InMemoryMediaRepository();
  const storage = new InMemoryStorage();
  const auditLog = new InMemoryAuditLog();
  for (const media of medias) {
    await repository.insert(media);
    for (const key of storageKeysOf(media)) await storage.put(key, new Uint8Array([1]));
  }
  const usages = new InMemoryMediaUsageSource(
    usedIds.map((mediaId) => ({ mediaId, module: "catalog", entityType: "product", entityId: "p1", entityName: "Produit", field: "image", href: null })),
  );
  const task = new PurgeOrphanMedia({
    repository,
    transaction: new InMemoryMediaTransaction(repository, auditLog),
    storage,
    usageSources: [usages],
    clock: fixedClock(NOW),
    graceDays: 30,
  });
  return { repository, storage, auditLog, task };
}

describe("PurgeOrphanMedia", () => {
  it("deletes an unused media older than the grace period, with its files, and journalises it", async () => {
    const { repository, storage, auditLog, task } = await setUp([aMedia("old-orphan", "2026-10-01T00:00:00Z")]);

    expect(await task.execute()).toEqual({ purged: 1 });
    expect(repository.items.size).toBe(0);
    expect(storage.files.size).toBe(0);
    expect(auditLog.entries[0]).toMatchObject({ userId: null, action: "media.orphanPurged", entityId: "old-orphan" });
  });

  it("never deletes a media that a content still uses", async () => {
    const { repository, storage, task } = await setUp([aMedia("used", "2026-01-01T00:00:00Z")], ["used"]);

    expect(await task.execute()).toEqual({ purged: 0 });
    expect(repository.items.has("used")).toBe(true);
    expect(storage.files.size).toBeGreaterThan(0);
  });

  it("leaves a recent upload alone: it may not be attached yet", async () => {
    const { repository, task } = await setUp([aMedia("fresh", "2026-12-10T00:00:00Z")]);

    expect(await task.execute()).toEqual({ purged: 0 });
    expect(repository.items.has("fresh")).toBe(true);
  });

  it("is idempotent and only removes the orphans among several media", async () => {
    const { repository, task } = await setUp([aMedia("a", "2026-01-01T00:00:00Z"), aMedia("b", "2026-01-01T00:00:00Z"), aMedia("c", "2026-01-01T00:00:00Z")], ["b"]);

    expect(await task.execute()).toEqual({ purged: 2 });
    expect(await task.execute()).toEqual({ purged: 0 });
    expect([...repository.items.keys()]).toEqual(["b"]);
  });
});
