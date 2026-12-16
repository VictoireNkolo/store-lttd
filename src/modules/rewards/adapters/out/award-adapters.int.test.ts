import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, rewards } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import type { AwardInput } from "../../application/award";

const actor = { userId: "user-1" };
const MEDIA = ["int-award-photo", "int-award-trophy", "int-award-certificate", "int-award-ceremony"];

async function reset(): Promise<void> {
  await prisma.award.deleteMany();
  await prisma.awardCategory.deleteMany();
  await prisma.auditLogEntry.deleteMany();
}

function input(categoryId: string | null, overrides: Partial<AwardInput> = {}): AwardInput {
  return {
    name: "Trophée du meilleur créateur streetwear",
    slug: "sgbc-awards-2020",
    event: "SGBC Awards 2020",
    organizer: "SGBC",
    categoryId,
    year: 2020,
    month: 12,
    location: "Cameroun",
    laureate: "founder",
    presentation: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Une distinction." }] }] },
    photoId: "int-award-photo",
    trophyPhotoId: "int-award-trophy",
    certificateId: "int-award-certificate",
    ceremonyPhotoIds: ["int-award-ceremony"],
    externalLink: null,
    productIds: [],
    showOnHome: true,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

describe("award adapters against PostgreSQL", () => {
  beforeEach(async () => {
    await reset();
    for (const id of MEDIA) await prisma.media.upsert({ where: { id }, update: { alt: "x" }, create: { id, originalName: `${id}.jpg`, mime: "image/webp", sizeKb: 1, alt: "x" } });
  });

  afterAll(async () => {
    await reset();
    await prisma.media.deleteMany({ where: { id: { in: MEDIA } } });
    await disconnect();
  });

  it("[BO-06 §6] counts the awards in the trash too, so that deleting their category never detaches them", async () => {
    const category = await rewards.admin((admin) => admin.saveCategory(actor, null, { name: "Mode", status: "published" }));
    const saved = await rewards.admin((admin) => admin.save(actor, null, input(category.id)));
    await rewards.admin((admin) => admin.remove(actor, saved.id));

    await expect(rewards.admin((admin) => admin.removeCategory(actor, category.id))).rejects.toMatchObject({ code: "AWARD_CATEGORY_IN_USE_TRASHED", count: 1, trashed: 1 });
    expect((await prisma.award.findUniqueOrThrow({ where: { id: saved.id } })).categoryId).toBe(category.id);
  });

  it("[BO-06.7] refuses an incomplete award with the list of what is missing, and stores nothing", async () => {
    const category = await rewards.admin((admin) => admin.saveCategory(actor, null, { name: "Trophée", status: "published" }));
    await expect(rewards.admin((admin) => admin.save(actor, null, input(category.id, { organizer: "", trophyPhotoId: null })))).rejects.toMatchObject({ code: "AWARD_INCOMPLETE", missing: ["organizer", "trophyPhoto"] });
    expect(await prisma.award.count()).toBe(0);
  });

  it("[BO-06.7] a complete award shows its meta and gallery through the public port; the page has none while nothing is published", async () => {
    const category = await rewards.admin((admin) => admin.saveCategory(actor, null, { name: "Trophée", status: "published" }));
    expect(await rewards.published.hasAwards()).toBe(false);

    await rewards.admin((admin) => admin.save(actor, null, input(category.id)));

    expect(await rewards.published.hasAwards()).toBe(true);
    const [award] = await rewards.published.list();
    expect(award).toMatchObject({ organizer: "SGBC", category: { name: "Trophée" }, trophyPhotoId: "int-award-trophy", ceremonyPhotoIds: ["int-award-ceremony"], year: 2020, month: 12 });
    expect(await rewards.published.keyFigures()).toEqual({ awards: 1, years: 1, events: 1 });
  });

  it("[BO-06.6] hiding or deleting an award takes it off the page at once, and keeps the journal", async () => {
    const category = await rewards.admin((admin) => admin.saveCategory(actor, null, { name: "Prix", status: "published" }));
    const saved = await rewards.admin((admin) => admin.save(actor, null, input(category.id)));
    await rewards.admin((admin) => admin.save(actor, saved.id, input(category.id, { status: "hidden" })));
    expect(await rewards.published.hasAwards()).toBe(false);
    await rewards.admin((admin) => admin.save(actor, saved.id, input(category.id)));
    await rewards.admin((admin) => admin.remove(actor, saved.id));
    expect(await rewards.published.hasAwards()).toBe(false);
    expect(await prisma.auditLogEntry.count({ where: { module: "rewards", action: "award.deleted" } })).toBe(1);
  });

  it("keeps an incomplete seeded award visible in the admin list with its missing fields", async () => {
    await prisma.award.create({ data: { slug: "seeded", name: "Seeded", year: 2020, status: "draft" } });
    const [row] = await rewards.queries.list();
    expect(row).toMatchObject({ slug: "seeded", organizer: "", categoryId: null, categoryName: null });
  });
});
