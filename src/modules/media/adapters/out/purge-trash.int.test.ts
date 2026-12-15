import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, scheduledTasks, settings } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const aMedia = (id: string) => ({ id, originalName: `${id}.png`, mime: "image/png", sizeKb: 10, createdAt: daysAgo(400) });

async function clean() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.partner.deleteMany();
  await prisma.partnerCategory.deleteMany();
  await prisma.deliveryZone.deleteMany();
  await prisma.media.deleteMany();
  await prisma.setting.deleteMany();
}

// The wiring of the composition root: one transaction and one journal entry per trash source, then the media.
describe("trash purge, as wired in the composition root", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("[BO-03.4] purges the old trash with one journal entry per module, deletes the media that nothing uses any more, and keeps the used and the never-attached ones", async () => {
    const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
    await prisma.media.createMany({ data: ["used", "of-purged", "of-trashed", "uploaded-ahead"].map(aMedia) });
    await prisma.partner.create({ data: { slug: "live", name: "Live", categoryId: category.id, logoDarkId: "used" } });
    await prisma.partner.create({ data: { slug: "gone", name: "Gone", categoryId: category.id, logoDarkId: "of-purged", deletedAt: daysAgo(31) } });
    await prisma.partner.create({ data: { slug: "trashed", name: "Trashed", categoryId: category.id, logoDarkId: "of-trashed", deletedAt: daysAgo(3) } });
    await prisma.deliveryZone.create({ data: { name: "Douala", deletedAt: daysAgo(40) } });

    const report = await scheduledTasks.purgeTrash.execute();

    expect(report).toMatchObject({ partners: 1, delivery: 1, media: 1 });
    expect((await prisma.media.findMany({ orderBy: { id: "asc" } })).map((row) => row.id)).toEqual(["of-trashed", "uploaded-ahead", "used"]);
    const entries = await prisma.auditLogEntry.findMany({ where: { action: "trash.purged" }, orderBy: { module: "asc" } });
    expect(entries.map((entry) => entry.module)).toEqual(["delivery", "partners"]);
    expect(await prisma.auditLogEntry.count({ where: { action: "media.orphanPurged" } })).toBe(1);
    expect(await scheduledTasks.purgeTrash.execute()).toMatchObject({ partners: 0, delivery: 0, media: 0 });
  });

  it("[D12] reads the retention settings at each run: a longer trash duration keeps what a shorter one would purge", async () => {
    const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
    await prisma.partner.create({ data: { slug: "old", name: "Old", categoryId: category.id, deletedAt: daysAgo(40) } });
    await prisma.setting.create({ data: { key: "retention", value: { ordersMonths: 36, contactMessagesMonths: 12, auditMonths: 12, trashDays: 60, orphanMediaDays: 30 } } });
    settings.reader.invalidate();

    expect(await scheduledTasks.purgeTrash.execute()).toMatchObject({ partners: 0 });
    expect(await prisma.partner.count()).toBe(1);
  });
});
