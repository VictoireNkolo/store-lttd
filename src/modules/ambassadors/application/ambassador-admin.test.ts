import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { MediaNotUsable, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import { InMemoryProductDirectory, product } from "@/modules/catalog/testing/in-memory-product-directory";
import { InMemoryAmbassadorRepository } from "../testing/in-memory-ambassadors";
import { AmbassadorAdmin } from "./ambassador-admin";
import { AmbassadorInvalid, AmbassadorSlugTaken, ConsentDocumentNotPdf, MissingConsent } from "./ambassador-errors";
import { displayStatusOf, socialUrl, type AmbassadorInput } from "./ambassador";
import { StoredPublishedAmbassadors } from "./stored-published-ambassadors";

const actor = { userId: "user-1" };
// The identifier tells the double the kind of the media: "*.pdf", "*.svg", otherwise a raster image. "consent-*" are in the private folder.
const kindOf = (id: string): ReferencedMediaKind => (id.endsWith(".pdf") ? "pdf" : id.endsWith(".svg") ? "svg" : "image");
const now = new Date("2026-12-12T10:00:00Z");

function input(overrides: Partial<AmbassadorInput> = {}): AmbassadorInput {
  return {
    name: "Ambassadeur 1",
    nickname: "",
    slug: "ambassadeur-1",
    profile: "Artiste",
    portraitId: "portrait-1",
    bio: "Une biographie courte.",
    instagram: "",
    tiktok: "",
    otherLinks: [],
    lookCaption: "Chemise God's Time",
    galleryIds: [],
    videos: [],
    productIds: ["p1"],
    campaigns: [],
    consentDate: new Date("2026-01-10T00:00:00Z"),
    consentEndDate: new Date("2027-12-31T00:00:00Z"),
    consentDocumentId: "consent-1.pdf",
    showOnHome: true,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

describe("AmbassadorAdmin and published ambassadors", () => {
  let repository: InMemoryAmbassadorRepository;
  let auditLog: InMemoryAuditLog;
  let usable: boolean;
  let admin: AmbassadorAdmin;
  let clockNow: Date;
  let published: StoredPublishedAmbassadors;

  beforeEach(() => {
    repository = new InMemoryAmbassadorRepository();
    auditLog = new InMemoryAuditLog();
    usable = true;
    clockNow = now;
    admin = new AmbassadorAdmin({
      ambassadors: repository,
      products: new InMemoryProductDirectory([product("p1"), product("p2")]),
      auditLog,
      media: { usabilityOf: async (ids) => ids.map((id) => ({ id, hasAlt: usable, kind: kindOf(id), private: id.startsWith("consent-") })) },
    });
    published = new StoredPublishedAmbassadors(repository, { now: () => clockNow });
  });

  it("[BO-06.5] refuses to publish without the agreement date and without the document", async () => {
    await expect(admin.save(actor, null, input({ consentDate: null }))).rejects.toMatchObject({ missing: ["date"] });
    await expect(admin.save(actor, null, input({ consentDocumentId: null }))).rejects.toMatchObject({ missing: ["document"] });
    await expect(admin.save(actor, null, input({ consentDate: null, consentDocumentId: null }))).rejects.toBeInstanceOf(MissingConsent);
    expect(repository.rows).toHaveLength(0);
  });

  it("[BO-06.5] saves a draft without consent, but then never shows it", async () => {
    await admin.save(actor, null, input({ status: "draft", consentDate: null, consentDocumentId: null }));
    expect(await published.list()).toEqual([]);
  });

  it("[FO-07.2] shows a published ambassador with a valid agreement", async () => {
    await admin.save(actor, null, input());
    expect((await published.list()).map((ambassador) => ambassador.slug)).toEqual(["ambassadeur-1"]);
  });

  it("[FO-07.2] hides the ambassador by itself once the rights ended, on the page, the home and the product modal", async () => {
    await admin.save(actor, null, input({ consentEndDate: new Date("2026-12-31T00:00:00Z") }));
    expect(await published.list()).toHaveLength(1);

    clockNow = new Date("2027-01-01T00:00:00Z");

    expect(await published.list()).toEqual([]);
    expect(await published.forHome()).toEqual([]);
    expect(await published.wearingProduct("p1")).toEqual([]);
    expect(await published.bySlug("ambassadeur-1")).toBeNull();
  });

  it("[BO-06.5] shows 'rights expired' instead of 'published' once the rights ended", async () => {
    const saved = await admin.save(actor, null, input({ consentEndDate: new Date("2026-12-31T00:00:00Z") }));
    expect(displayStatusOf(saved, now)).toBe("published");
    expect(displayStatusOf(saved, new Date("2027-01-01T00:00:00Z"))).toBe("rightsExpired");
  });

  it("[BO-06.5] raises the alert 30 days before the end of the rights", async () => {
    await admin.save(actor, null, input({ consentEndDate: new Date("2027-01-05T00:00:00Z") }));
    await admin.save(actor, null, input({ slug: "other", name: "Other", consentEndDate: new Date("2027-06-01T00:00:00Z") }));
    await admin.save(actor, null, input({ slug: "never", name: "Never", consentEndDate: null }));

    expect((await published.expiringWithin(30)).map((entry) => entry.name)).toEqual(["Ambassadeur 1"]);
  });

  it("[BO-06.5] lists the ambassadors who wear a product, for the 'Porté par' slot", async () => {
    await admin.save(actor, null, input({ productIds: ["p1"] }));
    await admin.save(actor, null, input({ slug: "two", name: "Two", productIds: ["p2"] }));
    await admin.save(actor, null, input({ slug: "draft", name: "Draft", productIds: ["p1"], status: "draft" }));

    expect((await published.wearingProduct("p1")).map((ambassador) => ambassador.slug)).toEqual(["ambassadeur-1"]);
    expect(Object.keys(await published.wearingProducts(["p1", "p2"]))).toEqual(["p1", "p2"]);
    expect(await published.wearingProduct("unknown")).toEqual([]);
  });

  it("never exposes the consent in the public view", async () => {
    await admin.save(actor, null, input());
    const [ambassador] = await published.list();
    expect(JSON.stringify(ambassador)).not.toContain("consent-1.pdf");
    expect(ambassador).not.toHaveProperty("consentDate");
  });

  it("[BO-06.5] hides an ambassador on demand and orders them", async () => {
    const first = await admin.save(actor, null, input());
    const second = await admin.save(actor, null, input({ slug: "two", name: "Two" }));
    await admin.reorder(actor, [second.id, first.id]);
    expect((await published.list()).map((ambassador) => ambassador.slug)).toEqual(["two", "ambassadeur-1"]);

    await admin.save(actor, first.id, input({ status: "hidden" }));
    expect((await published.list()).map((ambassador) => ambassador.slug)).toEqual(["two"]);
  });

  it("journals the changes without the consent document", async () => {
    await admin.save(actor, null, input());
    const entry = auditLog.entries[0];
    expect(entry).toMatchObject({ action: "ambassador.created", module: "ambassadors" });
    expect(JSON.stringify(entry)).not.toContain("consent-1.pdf");
  });

  it("refuses a missing portrait, a long bio, an unsafe link, unknown products and a slug already used", async () => {
    await expect(admin.save(actor, null, input({ portraitId: null }))).rejects.toBeInstanceOf(AmbassadorInvalid);
    await expect(admin.save(actor, null, input({ bio: "x".repeat(281) }))).rejects.toBeInstanceOf(AmbassadorInvalid);
    await expect(admin.save(actor, null, input({ otherLinks: ["javascript:alert(1)"] }))).rejects.toBeInstanceOf(AmbassadorInvalid);
    await expect(admin.save(actor, null, input({ productIds: ["missing"] }))).rejects.toBeInstanceOf(AmbassadorInvalid);
    await admin.save(actor, null, input());
    await expect(admin.save(actor, null, input({ name: "Other" }))).rejects.toBeInstanceOf(AmbassadorSlugTaken);
  });

  it("refuses a portrait without alternative text", async () => {
    usable = false;
    await expect(admin.save(actor, null, input())).rejects.toBeInstanceOf(MediaNotUsable);
  });

  it("[BO-07 §5] refuses a PDF or an SVG as portrait, gallery photo or share image, but keeps the agreement as a PDF", async () => {
    await expect(admin.save(actor, null, input({ portraitId: "portrait.pdf" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.save(actor, null, input({ galleryIds: ["look.svg"] }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.save(actor, null, input({ seoImageId: "share.pdf" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.save(actor, null, input({ consentDocumentId: "consent-2.pdf" }))).resolves.toBeDefined();
  });

  it("[BO-06.5] the consent is a PDF kept in the private folder: a photo, an SVG or a public PDF is refused", async () => {
    for (const consentDocumentId of ["scan.png", "scan.svg", "agreement.pdf"]) {
      await expect(admin.save(actor, null, input({ consentDocumentId }))).rejects.toBeInstanceOf(ConsentDocumentNotPdf);
    }
    expect(repository.rows).toHaveLength(0);
  });

  it("[BO-06.5] a private PDF is refused wherever a photo is expected", async () => {
    await expect(admin.save(actor, null, input({ portraitId: "consent-9.pdf" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.save(actor, null, input({ galleryIds: ["consent-9.png"] }))).rejects.toMatchObject({ reason: "wrongVisibility" });
  });

  it("[BO-06.5] an ambassador saved earlier with another kind of document can still be edited, until the document is replaced", async () => {
    const saved = await admin.save(actor, null, input({ status: "draft" }));
    repository.rows.find((row) => row.id === saved.id)!.consentDocumentId = "old-scan.png";

    await expect(admin.save(actor, saved.id, input({ status: "draft", consentDocumentId: "old-scan.png", bio: "Mise à jour." }))).resolves.toBeDefined();
    await expect(admin.save(actor, saved.id, input({ status: "draft", consentDocumentId: "other-scan.png" }))).rejects.toBeInstanceOf(ConsentDocumentNotPdf);
  });

  it("builds the address of a social profile from a handle", () => {
    expect(socialUrl("instagram", "@ltdd")).toBe("https://www.instagram.com/ltdd");
    expect(socialUrl("tiktok", "ltdd")).toBe("https://www.tiktok.com/@ltdd");
    expect(socialUrl("instagram", "https://instagram.com/x")).toBe("https://instagram.com/x");
    expect(socialUrl("instagram", " ")).toBeNull();
  });

  describe("bulk actions [BO-03.2]", () => {
    it("[BO-06.5] never publishes an ambassador without consent, and reports why", async () => {
      const ready = (await admin.save(actor, null, input({ slug: "ready", name: "Prête", status: "draft" }))).id;
      const withoutConsent = (await admin.save(actor, null, input({ slug: "no-consent", name: "Sans accord", status: "draft", consentDate: null, consentDocumentId: null }))).id;

      const result = await admin.bulk(actor, "publish", [ready, withoutConsent]);

      expect(result.done).toEqual([ready]);
      expect(result.failed).toEqual([{ id: withoutConsent, name: "Sans accord", code: "MISSING_CONSENT" }]);
      expect((await repository.findById(withoutConsent))?.status).toBe("draft");
    });

    it("hides and deletes several ambassadors, journaling each one", async () => {
      const first = (await admin.save(actor, null, input({ slug: "a", name: "A" }))).id;
      const second = (await admin.save(actor, null, input({ slug: "b", name: "B" }))).id;
      auditLog.entries.length = 0;

      await admin.bulk(actor, "hide", [first, second]);
      await admin.bulk(actor, "delete", [second]);

      expect(auditLog.actions()).toEqual(["ambassador.updated", "ambassador.updated", "ambassador.deleted"]);
      expect((await repository.findById(first))?.status).toBe("hidden");
      expect(await repository.findById(second)).toBeNull();
    });
  });

  it("[BO-03.2] stores a new order that names every ambassador once, and refuses any other list", async () => {
    const first = (await admin.save(actor, null, input({ slug: "a", name: "A" }))).id;
    const second = (await admin.save(actor, null, input({ slug: "b", name: "B" }))).id;

    await admin.reorder(actor, [second, first]);

    expect((await repository.list()).map((ambassador) => ambassador.id)).toEqual([second, first]);
    expect(auditLog.actions()).toContain("ambassador.reordered");
    await expect(admin.reorder(actor, [second])).rejects.toBeInstanceOf(AmbassadorInvalid);
  });
});
