import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryProductDirectory, product } from "@/modules/catalog/testing/in-memory-product-directory";
import { MediaNotUsable, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import { InMemoryAwardRepository } from "../testing/in-memory-awards";
import { keyFiguresOf, missingFields, sortAwards, type AwardInput } from "./award";
import { AwardAdmin } from "./award-admin";
import { AwardCategoryInUse, AwardIncomplete, AwardInvalid, AwardSlugTaken } from "./award-errors";
import { StoredPublishedAwards } from "./stored-published-awards";

const actor = { userId: "user-1" };
// The identifier tells the double the kind of the media: "*.pdf", "*.svg", otherwise a raster image.
const kindOf = (id: string): ReferencedMediaKind => (id.endsWith(".pdf") ? "pdf" : id.endsWith(".svg") ? "svg" : "image");

function input(categoryId: string, overrides: Partial<AwardInput> = {}): AwardInput {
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
    photoId: "photo",
    trophyPhotoId: "trophy",
    certificateId: "certificate",
    ceremonyPhotoIds: ["ceremony-1"],
    externalLink: null,
    productIds: ["p1"],
    showOnHome: true,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

describe("AwardAdmin and published awards", () => {
  let repository: InMemoryAwardRepository;
  let auditLog: InMemoryAuditLog;
  let alt: Record<string, boolean>;
  let admin: AwardAdmin;
  let published: StoredPublishedAwards;
  let trophy: string;

  beforeEach(() => {
    repository = new InMemoryAwardRepository();
    auditLog = new InMemoryAuditLog();
    alt = {};
    trophy = repository.addCategory("Trophée").id;
    admin = new AwardAdmin({
      awards: repository,
      products: new InMemoryProductDirectory([product("p1")]),
      auditLog,
      media: { usabilityOf: async (ids) => ids.map((id) => ({ id, hasAlt: alt[id] ?? true, kind: kindOf(id) })) },
    });
    published = new StoredPublishedAwards(repository);
  });

  it("[BO-06.7] refuses to save without organizer, category, trophy photo, certificate and a ceremony photo", async () => {
    for (const [overrides, field] of [
      [{ organizer: " " }, "organizer"],
      [{ categoryId: null }, "category"],
      [{ trophyPhotoId: null }, "trophyPhoto"],
      [{ certificateId: null }, "certificate"],
      [{ ceremonyPhotoIds: [] as string[] }, "ceremonyPhotos"],
      [{ photoId: null }, "photo"],
    ] as [Partial<AwardInput>, string][]) {
      await expect(admin.save(actor, null, input(trophy, overrides))).rejects.toMatchObject({ missing: [field] });
    }
    expect(repository.rows).toHaveLength(0);
  });

  it("[BO-06.7] lists every missing field at once", async () => {
    await expect(admin.save(actor, null, input(trophy, { organizer: "", trophyPhotoId: null, ceremonyPhotoIds: [] }))).rejects.toBeInstanceOf(AwardIncomplete);
    expect(missingFields({ ...input(trophy), organizer: "", trophyPhotoId: null, ceremonyPhotoIds: [] })).toEqual(["organizer", "trophyPhoto", "ceremonyPhotos"]);
  });

  it("[BO-06.7] once complete, the award shows its meta and gallery on the page with no other action", async () => {
    await admin.save(actor, null, input(trophy));

    const [award] = await published.list();
    expect(award).toMatchObject({ organizer: "SGBC", category: { name: "Trophée" }, trophyPhotoId: "trophy", certificateId: "certificate", ceremonyPhotoIds: ["ceremony-1"], year: 2020 });
    expect(auditLog.actions()).toEqual(["award.created"]);
  });

  it("[FO-07.3] has no page without a published award, and no home block", async () => {
    expect(await published.hasAwards()).toBe(false);
    await admin.save(actor, null, input(trophy, { status: "draft" }));
    await admin.save(actor, null, input(trophy, { slug: "hidden", name: "Hidden", status: "hidden" }));
    expect(await published.hasAwards()).toBe(false);
    expect(await published.forHome()).toEqual([]);

    await admin.save(actor, null, input(trophy, { slug: "live", name: "Live" }));
    expect(await published.hasAwards()).toBe(true);
    expect((await published.forHome()).map((award) => award.slug)).toEqual(["live"]);
  });

  it("[BO-06.6] hides and deletes an award immediately", async () => {
    const saved = await admin.save(actor, null, input(trophy));
    await admin.save(actor, saved.id, input(trophy, { status: "hidden" }));
    expect(await published.list()).toEqual([]);
    await admin.save(actor, saved.id, input(trophy));
    await admin.remove(actor, saved.id);
    expect(await published.hasAwards()).toBe(false);
  });

  it("orders chronologically (most recent first) or manually", async () => {
    const old = await admin.save(actor, null, input(trophy, { slug: "old", name: "Old", year: 2019 }));
    const recent = await admin.save(actor, null, input(trophy, { slug: "recent", name: "Recent", year: 2024, month: 3 }));
    const later = await admin.save(actor, null, input(trophy, { slug: "recent-later", name: "Recent later", year: 2024, month: 9 }));

    expect((await published.list()).map((award) => award.slug)).toEqual(["recent-later", "recent", "old"]);
    expect((await published.list({ order: "manual" })).map((award) => award.slug)).toEqual(["old", "recent", "recent-later"]);
    await admin.reorder(actor, [recent.id, old.id, later.id]);
    expect((await published.list({ order: "manual" })).map((award) => award.slug)).toEqual(["recent", "old", "recent-later"]);
  });

  it("filters by year and by category", async () => {
    const prize = repository.addCategory("Prix").id;
    await admin.save(actor, null, input(trophy, { slug: "a", name: "A", year: 2020 }));
    await admin.save(actor, null, input(prize, { slug: "b", name: "B", year: 2022 }));

    expect((await published.list({ year: 2022 })).map((award) => award.slug)).toEqual(["b"]);
    expect((await published.list({ categoryId: trophy })).map((award) => award.slug)).toEqual(["a"]);
  });

  it("computes the key figures from the published awards", () => {
    expect(keyFiguresOf([{ year: 2020, event: "SGBC" }, { year: 2020, event: "sgbc " }, { year: 2022, event: "Autre" }])).toEqual({ awards: 3, years: 2, events: 2 });
    expect(sortAwards([{ year: 1, month: null, position: 2 }, { year: 2, month: null, position: 1 }], "chronological")[0]?.year).toBe(2);
  });

  it("refuses a bad year, month, link, an unknown category or product and a slug already used", async () => {
    await expect(admin.save(actor, null, input(trophy, { year: 1800 }))).rejects.toBeInstanceOf(AwardInvalid);
    await expect(admin.save(actor, null, input(trophy, { month: 13 }))).rejects.toBeInstanceOf(AwardInvalid);
    await expect(admin.save(actor, null, input(trophy, { externalLink: "javascript:alert(1)" }))).rejects.toBeInstanceOf(AwardInvalid);
    await expect(admin.save(actor, null, input("missing"))).rejects.toBeInstanceOf(AwardInvalid);
    await expect(admin.save(actor, null, input(trophy, { productIds: ["missing"] }))).rejects.toBeInstanceOf(AwardInvalid);
    await admin.save(actor, null, input(trophy));
    await expect(admin.save(actor, null, input(trophy, { name: "Other" }))).rejects.toBeInstanceOf(AwardSlugTaken);
  });

  it("refuses a photo without alternative text but accepts a certificate without one (PDF)", async () => {
    alt = { certificate: false };
    await expect(admin.save(actor, null, input(trophy))).resolves.toBeDefined();
    alt = { trophy: false };
    await expect(admin.save(actor, null, input(trophy, { slug: "other", name: "Other" }))).rejects.toBeInstanceOf(MediaNotUsable);
  });

  it("[BO-07 §5] refuses a PDF or an SVG as a photo or a share image, and keeps the certificate free of kind", async () => {
    for (const overrides of [{ photoId: "photo.pdf" }, { trophyPhotoId: "trophy.svg" }, { ceremonyPhotoIds: ["ceremony.pdf"] }, { seoImageId: "share.svg" }]) {
      await expect(admin.save(actor, null, input(trophy, overrides))).rejects.toMatchObject({ reason: "wrongKind" });
    }
    await expect(admin.save(actor, null, input(trophy, { certificateId: "certificate.pdf" }))).resolves.toBeDefined();
  });

  it("sanitizes the rich presentation before saving", async () => {
    const dirty = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] } as never;
    const saved = await admin.save(actor, null, input(trophy, { presentation: dirty }));
    expect(JSON.stringify(saved.presentation)).not.toContain("javascript");
  });

  it("[BO-06 §6] does not delete a category whose awards are all in the trash, and says how many", async () => {
    const saved = await admin.save(actor, null, input(trophy));
    await admin.remove(actor, saved.id);

    await expect(admin.removeCategory(actor, trophy)).rejects.toMatchObject({ code: "AWARD_CATEGORY_IN_USE_TRASHED", count: 1, trashed: 1 });
  });

  it("manages the categories: add, hide, and no deletion while awards use it", async () => {
    await admin.save(actor, null, input(trophy));
    await expect(admin.removeCategory(actor, trophy)).rejects.toBeInstanceOf(AwardCategoryInUse);
    const created = await admin.saveCategory(actor, null, { name: "Distinction", status: "published" });
    await admin.saveCategory(actor, created.id, { name: "Distinction d'honneur", status: "hidden" });
    expect((await repository.findCategory(created.id))?.name).toBe("Distinction d'honneur");
    await admin.removeCategory(actor, created.id);
    expect(await repository.findCategory(created.id)).toBeNull();
  });

  describe("bulk actions [BO-03.2]", () => {
    it("publishes and hides several awards with the checks of a saved form", async () => {
      const first = (await admin.save(actor, null, input(trophy, { slug: "a", name: "A", status: "draft" }))).id;
      const second = (await admin.save(actor, null, input(trophy, { slug: "b", name: "B", status: "draft" }))).id;
      auditLog.entries.length = 0;

      expect((await admin.bulk(actor, "publish", [first, second])).done).toEqual([first, second]);
      expect(auditLog.actions()).toEqual(["award.updated", "award.updated"]);

      await admin.bulk(actor, "hide", [second]);
      expect((await repository.findById(second))?.status).toBe("hidden");
    });

    it("reports an award that no longer passes the mandatory media check, and keeps its status", async () => {
      const id = (await admin.save(actor, null, input(trophy, { status: "draft" }))).id;
      alt.trophy = false;

      const result = await admin.bulk(actor, "publish", [id]);

      expect(result.done).toEqual([]);
      expect(result.failed).toHaveLength(1);
      expect((await repository.findById(id))?.status).toBe("draft");
    });

    it("deletes several awards and journals each one", async () => {
      const first = (await admin.save(actor, null, input(trophy, { slug: "a", name: "A" }))).id;
      const result = await admin.bulk(actor, "delete", [first]);
      expect(result.done).toEqual([first]);
      expect(auditLog.actions()).toContain("award.deleted");
    });
  });

  it("[BO-03.2] stores a new order that names every award once, and refuses any other list", async () => {
    const first = (await admin.save(actor, null, input(trophy, { slug: "a", name: "A" }))).id;
    const second = (await admin.save(actor, null, input(trophy, { slug: "b", name: "B" }))).id;

    await admin.reorder(actor, [second, first]);

    expect((await repository.list()).map((award) => award.id)).toEqual([second, first]);
    await expect(admin.reorder(actor, [first, first])).rejects.toBeInstanceOf(AwardInvalid);
  });
});
