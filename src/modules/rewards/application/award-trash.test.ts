import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryProductDirectory, product } from "@/modules/catalog/testing/in-memory-product-directory";
import type { MediaUsability } from "@/shared/kernel/media-references";
import { EMPTY_RICH_DOC } from "@/shared/kernel/rich-text";
import { InMemoryAwardRepository } from "../testing/in-memory-awards";
import type { AwardInput } from "./award";
import { awardTrashBin } from "./award-trash";

const actor = { userId: "u1" };
const media: MediaUsability = { usabilityOf: async (ids) => ids.filter((id) => id !== "gone").map((id) => ({ id, hasAlt: true, kind: id.endsWith(".pdf") ? ("pdf" as const) : ("image" as const) })) };

function input(categoryId: string | null, overrides: Partial<AwardInput> = {}): AwardInput {
  return {
    name: "Prix de la création",
    slug: "prix-creation",
    event: "Gala",
    organizer: "Association",
    categoryId,
    year: 2026,
    month: null,
    location: "",
    laureate: "brand",
    presentation: EMPTY_RICH_DOC,
    photoId: "photo",
    trophyPhotoId: "trophy",
    certificateId: "certificate.pdf",
    ceremonyPhotoIds: ["ceremony"],
    externalLink: null,
    productIds: ["p1"],
    showOnHome: false,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

function setup() {
  const awards = new InMemoryAwardRepository();
  const auditLog = new InMemoryAuditLog();
  const category = awards.addCategory("Mode");
  const products = new InMemoryProductDirectory([product("p1")]);
  const trashed = async (overrides: Partial<AwardInput> = {}, categoryId: string | null = category.id) => {
    const award = await awards.save(null, input(categoryId, overrides));
    await awards.softDelete(award.id);
    return award.id;
  };
  return { awards, auditLog, trashed, category, bin: awardTrashBin({ store: awards, auditLog, media, products, awards }) };
}

describe("award trash", () => {
  it("[BO-03.4] lists the deleted awards with their year, not the live ones", async () => {
    const { awards, bin, trashed, category } = setup();
    const id = await trashed();
    await awards.save(null, input(category.id, { name: "Vivant", slug: "vivant" }));

    expect(await bin.list()).toEqual([{ kind: "award", id, name: "Prix de la création", detail: "2026", deletedAt: awards.now }]);
  });

  it("[BO-03.4] restores a complete award as it was, and journals it", async () => {
    const { awards, auditLog, bin, trashed } = setup();
    const id = await trashed();

    expect(await bin.restore(actor, "award", id)).toEqual({ name: "Prix de la création", hidden: false });

    expect(await awards.findById(id)).toMatchObject({ status: "published" });
    expect(auditLog.entries[0]).toMatchObject({ action: "award.restored", module: "rewards", entityType: "award", entityId: id });
  });

  it("[BO-03.4] brings back hidden a published award that is no longer complete", async () => {
    const { awards, bin, trashed } = setup();
    const noOrganizer = await trashed({ slug: "a", organizer: " " });
    const noCategory = await trashed({ slug: "b" }, null);
    const lostPhoto = await trashed({ slug: "c", trophyPhotoId: "gone" });
    const lostCertificate = await trashed({ slug: "d", certificateId: "gone" });
    const lostProduct = await trashed({ slug: "e", productIds: ["removed-product"] });

    for (const id of [noOrganizer, noCategory, lostPhoto, lostCertificate, lostProduct]) expect(await bin.restore(actor, "award", id)).toMatchObject({ hidden: true });
    expect(await awards.findById(noOrganizer)).toMatchObject({ status: "hidden" });
  });

  it("keeps a draft as a draft, even incomplete", async () => {
    const { awards, bin, trashed } = setup();
    const id = await trashed({ slug: "f", status: "draft", organizer: "" });

    expect(await bin.restore(actor, "award", id)).toMatchObject({ hidden: false });
    expect(await awards.findById(id)).toMatchObject({ status: "draft" });
  });

  it("refuses an award that is not in the trash", async () => {
    const { awards, bin, category } = setup();
    const alive = (await awards.save(null, input(category.id))).id;

    await expect(bin.restore(actor, "award", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
