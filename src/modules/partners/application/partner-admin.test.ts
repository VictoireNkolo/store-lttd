import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { MediaNotUsable } from "@/shared/kernel/media-references";
import { InMemoryPartnerRepository } from "../testing/in-memory-partners";
import type { PartnerInput } from "./partner";
import { PartnerAdmin } from "./partner-admin";
import { PartnerCategoryInUse, PartnerInvalid, PartnerSlugTaken } from "./partner-errors";
import { StoredPublishedPartners } from "./stored-published-partners";

const actor = { userId: "user-1" };
const now = new Date("2026-12-12T10:00:00Z");

function input(categoryId: string, overrides: Partial<PartnerInput> = {}): PartnerInput {
  return {
    name: "Crina Studio",
    slug: "crina-studio",
    acronym: "CS",
    categoryId,
    role: "Partenaire technologique IT",
    description: "Conçoit le site.",
    logoDarkId: null,
    logoLightId: null,
    link: null,
    openInNewTab: true,
    showOnHome: true,
    showOnPage: true,
    startsAt: null,
    endsAt: null,
    status: "published",
    ...overrides,
  };
}

describe("PartnerAdmin and published partners", () => {
  let repository: InMemoryPartnerRepository;
  let auditLog: InMemoryAuditLog;
  let usable: boolean;
  let admin: PartnerAdmin;
  let published: StoredPublishedPartners;
  let tech: string;
  let media: string;

  beforeEach(() => {
    repository = new InMemoryPartnerRepository();
    auditLog = new InMemoryAuditLog();
    usable = true;
    tech = repository.addCategory("tech", "Technologie").id;
    media = repository.addCategory("medias", "Médias").id;
    admin = new PartnerAdmin({ partners: repository, auditLog, media: { usabilityOf: async (ids) => ids.map((id) => ({ id, hasAlt: usable, kind: id.endsWith(".pdf") ? "pdf" : id.endsWith(".svg") ? "svg" : "image" })) } });
    published = new StoredPublishedPartners(repository, fixedClock(now));
  });

  it("[BO-06.4] adds a partner, journals it and shows it on the page and in the block", async () => {
    await admin.save(actor, null, input(tech));

    expect((await published.forPage()).map((partner) => partner.slug)).toEqual(["crina-studio"]);
    expect((await published.forHome()).map((partner) => partner.slug)).toEqual(["crina-studio"]);
    expect(auditLog.actions()).toEqual(["partner.created"]);
  });

  it("[BO-06.4] hides a partner that is hidden, draft, or switched off on the page", async () => {
    await admin.save(actor, null, input(tech, { slug: "a", name: "A", status: "hidden" }));
    await admin.save(actor, null, input(tech, { slug: "b", name: "B", status: "draft" }));
    await admin.save(actor, null, input(tech, { slug: "c", name: "C", showOnPage: false }));

    expect((await published.forPage()).map((partner) => partner.slug)).toEqual([]);
    expect((await published.forHome()).map((partner) => partner.slug)).toEqual(["c"]);
    expect(await published.hasPagePartners()).toBe(false);
  });

  it("[FO-07.4] a partner whose end date has passed disappears by itself, one that has not started yet is not shown", async () => {
    await admin.save(actor, null, input(tech, { slug: "ended", name: "Ended", endsAt: new Date("2026-12-01T00:00:00Z") }));
    await admin.save(actor, null, input(tech, { slug: "future", name: "Future", startsAt: new Date("2027-01-01T00:00:00Z") }));
    await admin.save(actor, null, input(tech, { slug: "current", name: "Current", endsAt: new Date("2027-01-01T00:00:00Z") }));

    expect((await published.forPage()).map((partner) => partner.slug)).toEqual(["current"]);
  });

  it("[FO-07.4] filters by type and only offers the types that have partners", async () => {
    await admin.save(actor, null, input(tech));
    await admin.save(actor, null, input(media, { slug: "crtv", name: "CRTV" }));
    await repository.addCategory("musique", "Musique");

    expect((await published.forPage({ typeSlug: "medias" })).map((partner) => partner.slug)).toEqual(["crtv"]);
    expect(await published.typesOnPage()).toEqual([
      { slug: "tech", name: "Technologie" },
      { slug: "medias", name: "Médias" },
    ]);
  });

  it("[BO-06.4] follows the order set by the team", async () => {
    const first = await admin.save(actor, null, input(tech, { slug: "first", name: "First" }));
    const second = await admin.save(actor, null, input(tech, { slug: "second", name: "Second" }));

    await admin.reorder(actor, [second.id, first.id]);

    expect((await published.forPage()).map((partner) => partner.slug)).toEqual(["second", "first"]);
  });

  it("[BO-06.4] moves a partner one step up or down, and stays put at the ends", async () => {
    const first = await admin.save(actor, null, input(tech, { slug: "first", name: "First" }));
    const second = await admin.save(actor, null, input(tech, { slug: "second", name: "Second" }));

    await admin.move(actor, second.id, "up");
    await admin.move(actor, second.id, "up");

    expect((await published.forPage()).map((partner) => partner.slug)).toEqual(["second", "first"]);
    await admin.move(actor, first.id, "down");
    expect((await published.forPage()).map((partner) => partner.slug)).toEqual(["second", "first"]);
  });

  it("[BO-06.4] removes a partner from the storefront when it is deleted", async () => {
    const saved = await admin.save(actor, null, input(tech));
    await admin.remove(actor, saved.id);
    expect(await published.hasPagePartners()).toBe(false);
    expect(auditLog.actions()).toContain("partner.deleted");
  });

  it("refuses a link that is not http(s), a description over 240 characters, an unknown category and dates in the wrong order", async () => {
    await expect(admin.save(actor, null, input(tech, { link: "javascript:alert(1)" }))).rejects.toBeInstanceOf(PartnerInvalid);
    await expect(admin.save(actor, null, input(tech, { description: "x".repeat(241) }))).rejects.toBeInstanceOf(PartnerInvalid);
    await expect(admin.save(actor, null, input("missing"))).rejects.toBeInstanceOf(PartnerInvalid);
    await expect(admin.save(actor, null, input(tech, { startsAt: new Date("2027-02-01"), endsAt: new Date("2027-01-01") }))).rejects.toBeInstanceOf(PartnerInvalid);
  });

  it("refuses a slug already used, but lets a partner keep its own", async () => {
    const saved = await admin.save(actor, null, input(tech));
    await expect(admin.save(actor, null, input(tech, { name: "Other" }))).rejects.toBeInstanceOf(PartnerSlugTaken);
    await expect(admin.save(actor, saved.id, input(tech, { role: "Nouveau rôle" }))).resolves.toMatchObject({ role: "Nouveau rôle" });
  });

  it("refuses a logo without alternative text", async () => {
    usable = false;
    await expect(admin.save(actor, null, input(tech, { logoDarkId: "logo-1" }))).rejects.toBeInstanceOf(MediaNotUsable);
  });

  it("[BO-07 §5] accepts an SVG or raster logo but refuses a PDF", async () => {
    await expect(admin.save(actor, null, input(tech, { logoDarkId: "logo.svg", logoLightId: "logo.png" }))).resolves.toBeDefined();
    await expect(admin.save(actor, null, input(tech, { slug: "pdf", logoLightId: "logo.pdf" }))).rejects.toMatchObject({ reason: "wrongKind" });
  });

  it("keeps the link of a partner optional and the link opens in a new tab by default", async () => {
    await admin.save(actor, null, input(tech, { link: "https://crinastudio.com/" }));
    const [partner] = await published.forPage();
    expect(partner).toMatchObject({ link: "https://crinastudio.com/", openInNewTab: true });
  });

  it("[BO-06 §4] does not delete a category whose partners are all in the trash, and says how many", async () => {
    const saved = await admin.save(actor, null, input(tech));
    await admin.remove(actor, saved.id);

    await expect(admin.removeCategory(actor, tech)).rejects.toMatchObject({ code: "PARTNER_CATEGORY_IN_USE_TRASHED", count: 1, trashed: 1 });
    expect(await repository.findCategory(tech)).not.toBeNull();
  });

  it("does not delete a category that still has partners", async () => {
    await admin.save(actor, null, input(tech));
    await expect(admin.removeCategory(actor, tech)).rejects.toBeInstanceOf(PartnerCategoryInUse);
    const empty = repository.addCategory("musique", "Musique");
    await admin.removeCategory(actor, empty.id);
    expect(await repository.findCategory(empty.id)).toBeNull();
  });

  describe("bulk actions [BO-03.2]", () => {
    it("publishes and hides several partners, each with its own journal entry", async () => {
      const first = (await admin.save(actor, null, input(tech, { slug: "a", name: "A", status: "draft" }))).id;
      const second = (await admin.save(actor, null, input(tech, { slug: "b", name: "B", status: "draft" }))).id;
      auditLog.entries.length = 0;

      const published = await admin.bulk(actor, "publish", [first, second]);
      expect(published).toEqual({ done: [first, second], failed: [] });
      expect(auditLog.actions()).toEqual(["partner.updated", "partner.updated"]);

      await admin.bulk(actor, "hide", [first]);
      expect((await repository.findById(first))?.status).toBe("hidden");
      expect((await repository.findById(second))?.status).toBe("published");
    });

    it("deletes several partners into the trash and reports one that does not exist", async () => {
      const first = (await admin.save(actor, null, input(tech, { slug: "a", name: "A" }))).id;

      const result = await admin.bulk(actor, "delete", [first, "missing"]);

      expect(result.done).toEqual([first]);
      expect(result.failed).toEqual([{ id: "missing", name: "missing", code: "NOT_FOUND" }]);
      expect(auditLog.actions()).toContain("partner.deleted");
    });
  });

  it("[BO-03.2] stores a new order that names every partner once, and refuses any other list", async () => {
    const first = (await admin.save(actor, null, input(tech, { slug: "a", name: "A" }))).id;
    const second = (await admin.save(actor, null, input(tech, { slug: "b", name: "B" }))).id;

    await admin.reorder(actor, [second, first]);

    expect((await repository.list({})).map((partner) => partner.id)).toEqual([second, first]);
    await expect(admin.reorder(actor, [second])).rejects.toBeInstanceOf(PartnerInvalid);
    await expect(admin.reorder(actor, [second, first, "forged"])).rejects.toBeInstanceOf(PartnerInvalid);
  });
});
