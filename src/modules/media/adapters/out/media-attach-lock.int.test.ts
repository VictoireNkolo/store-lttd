import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { audit } from "@/composition-root";
import { fixedClock } from "@/shared/kernel/clock";
import { assertUsableMedia } from "@/shared/kernel/media-references";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";
import { PurgeOrphanMedia } from "../../application/purge-orphan-media";
import type { MediaUsageSource } from "../../ports/media-usage-source";
import { InMemoryStorage } from "../../testing/in-memory-media";
import { PrismaMediaLifecycle } from "./prisma-media-lifecycle";
import { PrismaMediaRepository } from "./prisma-media-repository";
import { PrismaMediaTransaction } from "./prisma-media-transaction";

const DAY_MS = 86_400_000;
const aMedia = (id: string) => ({ id, originalName: `${id}.png`, mime: "image/png", sizeKb: 10, alt: "Bannière" });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Committed uses only, read outside the transactions under test, like the real usage sources.
const campaignBanners: MediaUsageSource = {
  usagesOf: async (mediaIds) =>
    (await prisma.campaign.findMany({ where: { bannerId: { in: mediaIds } }, select: { id: true, name: true, bannerId: true } })).map((row) => ({
      mediaId: row.bannerId ?? "",
      module: "campaigns",
      entityType: "campaign",
      entityId: row.id,
      entityName: row.name,
      field: "banner",
      href: null,
    })),
};

const aCampaignWithBanner = (bannerId: string) => ({
  name: "Soldes",
  slug: `soldes-${bannerId}`,
  discountType: "percentage" as const,
  value: 10,
  startsAt: new Date("2026-12-01T00:00:00Z"),
  endsAt: new Date("2026-12-31T00:00:00Z"),
  bannerId,
});

async function clean() {
  await prisma.campaign.deleteMany();
  await prisma.auditLogEntry.deleteMany({ where: { module: "media" } });
  await prisma.media.deleteMany();
}

describe("attaching a media and purging it, against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  const purge = () =>
    new PurgeOrphanMedia({
      transaction: new PrismaMediaTransaction(new PrismaUnitOfWork(prisma), () => audit.log),
      lifecycle: new PrismaMediaLifecycle(prisma),
      storage: new InMemoryStorage(),
      usageSources: [campaignBanners],
      clock: fixedClock(new Date()),
      orphanMediaDays: async () => 30,
    });

  it("[M1] the dashboard's plain read takes no lock: it does not wait for a deletion in progress", async () => {
    await prisma.media.create({ data: aMedia("banner") });
    const deleting = prisma.$transaction(
      async (tx) => {
        await new PrismaMediaRepository(tx).findForDeletion("banner");
        await pause(1_500);
      },
      { timeout: 10_000 },
    );
    await pause(150);

    const startedAt = Date.now();
    expect(await new PrismaMediaRepository(prisma).usabilityOf(["banner"])).toHaveLength(1);
    expect(Date.now() - startedAt).toBeLessThan(1_000);
    await deleting;
  });

  it("[M1] the purge waits for an attachment in progress, then sees the new use and keeps the media", async () => {
    await prisma.media.create({ data: aMedia("banner") });
    const events: string[] = [];
    const attaching = prisma.$transaction(
      async (tx) => {
        await assertUsableMedia(new PrismaMediaRepository(tx), ["banner"]);
        await pause(800);
        await tx.campaign.create({ data: aCampaignWithBanner("banner") });
        events.push("attached");
      },
      { timeout: 10_000 },
    );
    await pause(150);

    // Unused at the first check (outside the transaction), then blocked on the row until the attachment commits.
    const result = await purge().execute({ candidateIds: ["banner"] });
    events.push("purge done");
    await attaching;

    expect(events).toEqual(["attached", "purge done"]);
    expect(result).toEqual({ purged: 0 });
    expect(await prisma.media.findUnique({ where: { id: "banner" } })).not.toBeNull();
  });

  it("[M1] an attachment that comes after the deletion has locked the row finds no media, and is refused", async () => {
    await prisma.media.create({ data: aMedia("banner") });
    const deleting = prisma.$transaction(
      async (tx) => {
        const repository = new PrismaMediaRepository(tx);
        expect(await repository.findForDeletion("banner")).not.toBeNull();
        await pause(800);
        await repository.delete("banner");
      },
      { timeout: 10_000 },
    );
    await pause(150);

    const attaching = prisma.$transaction((tx) => assertUsableMedia(new PrismaMediaRepository(tx), ["banner"]), { timeout: 10_000 });
    await deleting;

    await expect(attaching).rejects.toMatchObject({ reason: "missing" });
  });

  it("[M2] the attach check restarts the orphan delay of the media it finds", async () => {
    const markedAt = new Date(Date.now() - 40 * DAY_MS);
    await prisma.media.create({ data: { ...aMedia("photo"), lastSeenUsedAt: markedAt, orphanedSince: markedAt } });
    await prisma.media.create({ data: { ...aMedia("other"), lastSeenUsedAt: markedAt, orphanedSince: markedAt } });

    // The plain read changes nothing; the attachment restarts the delay.
    await new PrismaMediaRepository(prisma).usabilityOf(["photo"]);
    expect((await prisma.media.findUniqueOrThrow({ where: { id: "photo" } })).orphanedSince).toEqual(markedAt);
    await prisma.$transaction((tx) => assertUsableMedia(new PrismaMediaRepository(tx), ["photo"]));

    expect(await prisma.media.findUniqueOrThrow({ where: { id: "photo" } })).toMatchObject({ orphanedSince: null, lastSeenUsedAt: markedAt });
    expect((await prisma.media.findUniqueOrThrow({ where: { id: "other" } })).orphanedSince).toEqual(markedAt);
    // Detached again before the next pass: the pass marks it now, so it is not deleted with the old date.
    expect(await purge().execute({ candidateIds: [] })).toEqual({ purged: 1 });
    expect((await prisma.media.findMany()).map((row) => row.id)).toEqual(["photo"]);
    expect((await prisma.media.findUniqueOrThrow({ where: { id: "photo" } })).orphanedSince).not.toBeNull();
  });
});
