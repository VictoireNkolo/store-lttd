import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryProductDirectory, product } from "@/modules/catalog/testing/in-memory-product-directory";
import type { MediaUsability } from "@/shared/kernel/media-references";
import { InMemoryAmbassadorRepository } from "../testing/in-memory-ambassadors";
import type { AmbassadorInput } from "./ambassador";
import { ambassadorTrashBin } from "./ambassador-trash";

const actor = { userId: "u1" };
const media: MediaUsability = { usabilityOf: async (ids) => ids.filter((id) => id !== "gone").map((id) => ({ id, hasAlt: true, kind: id.endsWith(".pdf") ? ("pdf" as const) : ("image" as const), private: id.startsWith("consent-") })) };

function input(overrides: Partial<AmbassadorInput> = {}): AmbassadorInput {
  return {
    name: "Ambassadeur 1",
    nickname: "Amb",
    slug: "ambassadeur-1",
    profile: "Artiste",
    portraitId: "portrait-1",
    bio: "",
    instagram: "",
    tiktok: "",
    otherLinks: [],
    lookCaption: "",
    galleryIds: [],
    videos: [],
    productIds: ["p1"],
    campaigns: [],
    consentDate: new Date("2026-01-10T00:00:00Z"),
    consentEndDate: new Date("2027-12-31T00:00:00Z"),
    consentDocumentId: "consent-document.pdf",
    showOnHome: false,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

async function trashed(ambassadors: InMemoryAmbassadorRepository, overrides: Partial<AmbassadorInput> = {}): Promise<string> {
  const ambassador = await ambassadors.save(null, input(overrides));
  await ambassadors.softDelete(ambassador.id);
  return ambassador.id;
}

function setup() {
  const ambassadors = new InMemoryAmbassadorRepository();
  const auditLog = new InMemoryAuditLog();
  const products = new InMemoryProductDirectory([product("p1")]);
  return { ambassadors, auditLog, bin: ambassadorTrashBin({ store: ambassadors, auditLog, media, products }) };
}

describe("ambassador trash", () => {
  it("[BO-03.4] lists the deleted ambassadors with their nickname, not the live ones", async () => {
    const { ambassadors, bin } = setup();
    const id = await trashed(ambassadors);
    await ambassadors.save(null, input({ name: "Vivant", slug: "vivant" }));

    expect(await bin.list()).toEqual([{ kind: "ambassador", id, name: "Ambassadeur 1", detail: "Amb", deletedAt: ambassadors.now }]);
  });

  it("[BO-03.4] restores an ambassador whose rights are in order, and journals it", async () => {
    const { ambassadors, auditLog, bin } = setup();
    const id = await trashed(ambassadors);

    expect(await bin.restore(actor, "ambassador", id)).toEqual({ name: "Ambassadeur 1", hidden: false });

    expect(await ambassadors.findById(id)).toMatchObject({ status: "published" });
    expect(auditLog.entries[0]).toMatchObject({ action: "ambassador.restored", module: "ambassadors", entityType: "ambassador", entityId: id });
  });

  it("[BO-03.4] a compliant private consent PDF comes back published, a public or non-PDF document comes back hidden", async () => {
    const { ambassadors, bin } = setup();
    const compliant = await trashed(ambassadors, { slug: "ok", consentDocumentId: "consent-signed.pdf" });
    const publicPdf = await trashed(ambassadors, { slug: "pub", consentDocumentId: "agreement.pdf" });
    const scan = await trashed(ambassadors, { slug: "scan", consentDocumentId: "scan.png" });

    expect(await bin.restore(actor, "ambassador", compliant)).toMatchObject({ hidden: false });
    expect(await bin.restore(actor, "ambassador", publicPdf)).toMatchObject({ hidden: true });
    expect(await bin.restore(actor, "ambassador", scan)).toMatchObject({ hidden: true });
  });

  it("[BO-03.4] brings back hidden a published ambassador without image rights: no consent, no publication", async () => {
    const { ambassadors, bin } = setup();
    const noDate = await trashed(ambassadors, { slug: "a", consentDate: null });
    const noDocument = await trashed(ambassadors, { slug: "b", consentDocumentId: null });

    expect(await bin.restore(actor, "ambassador", noDate)).toMatchObject({ hidden: true });
    expect(await bin.restore(actor, "ambassador", noDocument)).toMatchObject({ hidden: true });
    expect(await ambassadors.findById(noDate)).toMatchObject({ status: "hidden" });
  });

  it("[BO-03.4] brings back hidden a published ambassador whose portrait, photo or product is gone", async () => {
    const { ambassadors, bin } = setup();
    const portrait = await trashed(ambassadors, { slug: "c", portraitId: "gone" });
    const photo = await trashed(ambassadors, { slug: "d", galleryIds: ["gone"] });
    const worn = await trashed(ambassadors, { slug: "e", productIds: ["p1", "removed-product"] });

    for (const id of [portrait, photo, worn]) expect(await bin.restore(actor, "ambassador", id)).toMatchObject({ hidden: true });
  });

  it("keeps a draft as a draft, whatever its rights", async () => {
    const { ambassadors, bin } = setup();
    const id = await trashed(ambassadors, { slug: "f", status: "draft", consentDate: null });

    expect(await bin.restore(actor, "ambassador", id)).toMatchObject({ hidden: false });
    expect(await ambassadors.findById(id)).toMatchObject({ status: "draft" });
  });

  it("refuses an ambassador that is not in the trash", async () => {
    const { ambassadors, bin } = setup();
    const alive = (await ambassadors.save(null, input())).id;

    await expect(bin.restore(actor, "ambassador", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
