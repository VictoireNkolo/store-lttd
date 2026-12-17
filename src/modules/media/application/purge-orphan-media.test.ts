import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryMediaLifecycle, InMemoryMediaRepository, InMemoryMediaTransaction, InMemoryMediaUsageSource, InMemoryStorage } from "../testing/in-memory-media";
import type { Media } from "./media";
import { storageKeysOf } from "./media-files";
import { PurgeOrphanMedia } from "./purge-orphan-media";

const DAY_MS = 86_400_000;
const START = new Date("2026-12-15T03:00:00Z");

function aMedia(id: string): Media {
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
    focal: { x: 50, y: 50 }, crop: null,
    formats: [{ name: "w480", width: 480, height: 480, mime: "image/webp" }],
    // Very old on purpose: the creation date plays no part in the decision.
    createdAt: new Date("2020-01-01T00:00:00Z"),
    updatedAt: new Date("2020-01-01T00:00:00Z"),
  };
}

async function setUp(ids: string[], usedIds: string[] = []) {
  const repository = new InMemoryMediaRepository();
  const storage = new InMemoryStorage();
  const auditLog = new InMemoryAuditLog();
  for (const id of ids) {
    const media = aMedia(id);
    await repository.insert(media);
    for (const key of storageKeysOf(media)) await storage.put(key, new Uint8Array([1]));
  }
  const usages = new InMemoryMediaUsageSource();
  const setUsed = (...mediaIds: string[]) => {
    usages.usages.length = 0;
    usages.usages.push(...mediaIds.map((mediaId) => ({ mediaId, module: "catalog", entityType: "product", entityId: "p1", entityName: "Produit", field: "image", href: null })));
  };
  setUsed(...usedIds);
  const lifecycle = new InMemoryMediaLifecycle(repository);
  let now = START;
  const run = (candidateIds: string[] = []) =>
    new PurgeOrphanMedia({
      transaction: new InMemoryMediaTransaction(repository, auditLog),
      lifecycle,
      storage,
      usageSources: [usages],
      clock: fixedClock(now),
      orphanMediaDays: async () => 30,
    }).execute({ candidateIds });
  const advance = (days: number) => {
    now = new Date(now.getTime() + days * DAY_MS);
  };
  return { repository, storage, auditLog, lifecycle, use: setUsed, run, advance };
}

describe("PurgeOrphanMedia", () => {
  it("never purges a media that was never attached, however old it is", async () => {
    const { repository, run, advance } = await setUp(["uploaded-ahead"]);

    await run();
    advance(400);
    expect(await run()).toEqual({ purged: 0 });
    expect(repository.items.has("uploaded-ahead")).toBe(true);
  });

  it("marks a media that was used and is not any more, and deletes it only after the grace period", async () => {
    const { repository, storage, auditLog, use, run, advance } = await setUp(["old-color-photo"], ["old-color-photo"]);
    await run();

    use();
    advance(1);
    expect(await run()).toEqual({ purged: 0 });
    advance(20);
    expect(await run()).toEqual({ purged: 0 });
    expect(repository.items.has("old-color-photo")).toBe(true);

    advance(11);
    expect(await run()).toEqual({ purged: 1 });
    expect(repository.items.size).toBe(0);
    expect(storage.files.size).toBe(0);
    expect(auditLog.entries[0]).toMatchObject({ userId: null, action: "media.orphanPurged", entityId: "old-color-photo" });
  });

  it("forgets the mark when the media is used again, and starts the delay over when it is detached again", async () => {
    const { repository, lifecycle, use, run, advance } = await setUp(["photo"], ["photo"]);
    await run();
    use();
    advance(1);
    await run();
    expect(lifecycle.states.get("photo")?.orphanedSince).not.toBeNull();

    use("photo");
    advance(25);
    await run();
    expect(lifecycle.states.get("photo")?.orphanedSince).toBeNull();

    use();
    advance(10);
    await run();
    advance(25);
    expect(await run()).toEqual({ purged: 0 });
    expect(repository.items.has("photo")).toBe(true);
  });

  it("[M2] restarts the delay of a media attached then detached again between two passes, which no pass saw used", async () => {
    const { repository, lifecycle, use, run, advance } = await setUp(["photo"], ["photo"]);
    await run();
    use();
    advance(1);
    await run();
    expect(lifecycle.states.get("photo")?.orphanedSince).not.toBeNull();

    // Attached (the attach check of the media module) and detached again before the next pass.
    advance(20);
    await repository.reserveForAttachment(["photo"]);
    expect(lifecycle.states.get("photo")?.orphanedSince).toBeNull();

    advance(11);
    expect(await run()).toEqual({ purged: 0 });
    expect(repository.items.has("photo")).toBe(true);
    advance(29);
    expect(await run()).toEqual({ purged: 0 });
    advance(2);
    expect(await run()).toEqual({ purged: 1 });
  });

  it("[M1] reads the media to delete through the locking read, in the transaction of the deletion", async () => {
    const { repository, use, run, advance } = await setUp(["photo"], ["photo"]);
    await run();
    use();
    advance(1);
    await run();
    advance(31);

    expect(await run()).toEqual({ purged: 1 });
    expect(repository.lockedIds).toEqual(["photo"]);
  });

  it("deletes at once the unused media of the items that the trash purge has just deleted, and keeps the ones still used", async () => {
    const { repository, run } = await setUp(["of-purged-item", "shared", "unrelated"], ["shared"]);

    expect(await run(["of-purged-item", "shared"])).toEqual({ purged: 1 });
    expect([...repository.items.keys()].sort()).toEqual(["shared", "unrelated"]);
  });

  it("removes the private file of a consent document that its ambassador no longer uses", async () => {
    const { repository, storage, run, advance, use } = await setUp(["consent-doc"], ["consent-doc"]);
    const media = { ...aMedia("consent-doc"), folder: "consents" as const, mime: "application/pdf", formats: [] };
    repository.items.set(media.id, media);
    storage.files.clear();
    await storage.put("private/consent-doc/1/original.pdf", new Uint8Array([1]));
    await run();

    use();
    advance(1);
    await run();
    advance(31);
    expect(await run()).toEqual({ purged: 1 });
    expect(storage.files.size).toBe(0);
  });

  it("checks the usage again in the transaction: a media attached since the first check stays", async () => {
    const { repository } = await setUp(["raced"]);
    const attachedLate = new InMemoryMediaUsageSource();
    let calls = 0;
    // The first check sees it unused; the second one (inside the deletion) sees it used.
    const late = { usagesOf: async (ids: string[]) => (++calls >= 2 ? attachedLate.usagesOf(ids) : []) };
    attachedLate.usages.push({ mediaId: "raced", module: "catalog", entityType: "product", entityId: "p", entityName: "P", field: "image", href: null });
    const lifecycle = new InMemoryMediaLifecycle(repository);
    const task = new PurgeOrphanMedia({
      transaction: new InMemoryMediaTransaction(repository, new InMemoryAuditLog()),
      lifecycle,
      storage: new InMemoryStorage(),
      usageSources: [late],
      clock: fixedClock(START),
      orphanMediaDays: async () => 30,
    });

    expect(await task.execute({ candidateIds: ["raced"] })).toEqual({ purged: 0 });
    expect(repository.items.has("raced")).toBe(true);
  });
});
