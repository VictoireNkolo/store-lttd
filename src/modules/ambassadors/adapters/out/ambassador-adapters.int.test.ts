import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ambassadors, disconnect } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import type { AmbassadorInput } from "../../application/ambassador";

const actor = { userId: "user-1" };
const MEDIA = ["int-amb-portrait"];
const DOCUMENT = "int-amb-document";

async function reset(): Promise<void> {
  await prisma.ambassador.deleteMany();
  await prisma.auditLogEntry.deleteMany();
}

function input(productIds: string[], overrides: Partial<AmbassadorInput> = {}): AmbassadorInput {
  return {
    name: "Ambassadeur 1",
    nickname: "",
    slug: "ambassadeur-1",
    profile: "Artiste",
    portraitId: "int-amb-portrait",
    bio: "Une biographie.",
    instagram: "",
    tiktok: "",
    otherLinks: [],
    lookCaption: "",
    galleryIds: [],
    videos: [{ url: "https://www.youtube.com/watch?v=abc", caption: "Clip" }],
    productIds,
    campaigns: [{ title: "Soldes", text: "", period: "2026" }],
    consentDate: new Date("2026-01-01T00:00:00Z"),
    consentEndDate: null,
    consentDocumentId: "int-amb-document",
    showOnHome: true,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

describe("ambassador adapters against PostgreSQL", () => {
  let productId = "";

  beforeEach(async () => {
    await reset();
    for (const id of MEDIA) await prisma.media.upsert({ where: { id }, update: { alt: "x" }, create: { id, originalName: `${id}.jpg`, mime: "image/webp", sizeKb: 1, alt: "x" } });
    // The agreement is the signed PDF, in the private folder (decision of 16 Dec 2026).
    await prisma.media.upsert({ where: { id: DOCUMENT }, update: { folder: "consents", mime: "application/pdf" }, create: { id: DOCUMENT, originalName: "accord.pdf", mime: "application/pdf", folder: "consents", sizeKb: 1 } });
    const brand = await prisma.brand.upsert({ where: { slug: "int-amb-brand" }, update: {}, create: { name: "Int brand", slug: "int-amb-brand" } });
    const chart = await prisma.sizeChart.upsert({ where: { slug: "int-amb-chart" }, update: {}, create: { slug: "int-amb-chart", name: "Int chart", sizes: ["M"] } });
    productId = (await prisma.product.upsert({ where: { ref: "INT-AMB-001" }, update: {}, create: { ref: "INT-AMB-001", slug: "int-amb-product", name: "Produit", brandId: brand.id, sizeChartId: chart.id, basePrice: 1000, status: "published" } })).id;
  });

  afterAll(async () => {
    await reset();
    await prisma.media.deleteMany({ where: { id: { in: [...MEDIA, DOCUMENT] } } });
    await prisma.product.deleteMany({ where: { ref: "INT-AMB-001" } });
    await prisma.brand.deleteMany({ where: { slug: "int-amb-brand" } });
    await prisma.sizeChart.deleteMany({ where: { slug: "int-amb-chart" } });
    await disconnect();
  });

  it("[BO-06.5] refuses to publish without consent, and nothing is stored nor journaled", async () => {
    await expect(ambassadors.admin((admin) => admin.save(actor, null, input([], { consentDate: null, consentDocumentId: null })))).rejects.toMatchObject({ code: "MISSING_CONSENT" });
    expect(await prisma.ambassador.count()).toBe(0);
    expect(await prisma.auditLogEntry.count({ where: { module: "ambassadors" } })).toBe(0);
  });

  it("[FO-07.2] serves a published ambassador with valid rights, and hides it once the rights ended", async () => {
    const saved = await ambassadors.admin((admin) => admin.save(actor, null, input([productId], { consentEndDate: new Date("2099-01-01T00:00:00Z") })));
    expect((await ambassadors.published.list()).map((ambassador) => ambassador.slug)).toEqual(["ambassadeur-1"]);
    expect((await ambassadors.published.wearingProduct(productId)).map((ambassador) => ambassador.slug)).toEqual(["ambassadeur-1"]);

    await prisma.ambassador.update({ where: { id: saved.id }, data: { consentEndDate: new Date("2020-01-01T00:00:00Z") } });
    expect(await ambassadors.published.list()).toEqual([]);
    expect(await ambassadors.published.forHome()).toEqual([]);
    expect(await ambassadors.published.wearingProduct(productId)).toEqual([]);
  });

  it("[BO-06.5] raises the dashboard alert 30 days before the end of the rights, and keeps the document out of the public view", async () => {
    await ambassadors.admin((admin) => admin.save(actor, null, input([], { consentEndDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) })));

    expect((await ambassadors.consentAlerts.expiringWithin(30)).map((entry) => entry.name)).toEqual(["Ambassadeur 1"]);
    const [publicView] = await ambassadors.published.list();
    expect(JSON.stringify(publicView)).not.toContain("int-amb-document");
    expect(publicView?.videos).toEqual([{ url: "https://www.youtube.com/watch?v=abc", caption: "Clip" }]);
  });

  it("[BO-06.5] refuses a consent document that is a photo or a public PDF, with the real media reader", async () => {
    await prisma.media.upsert({ where: { id: "int-amb-public-pdf" }, update: {}, create: { id: "int-amb-public-pdf", originalName: "a.pdf", mime: "application/pdf", folder: "other", sizeKb: 1 } });
    try {
      for (const consentDocumentId of ["int-amb-portrait", "int-amb-public-pdf"]) {
        await expect(ambassadors.admin((admin) => admin.save(actor, null, input([], { consentDocumentId })))).rejects.toMatchObject({ code: "CONSENT_DOCUMENT_NOT_PDF" });
      }
      expect(await prisma.ambassador.count()).toBe(0);
    } finally {
      await prisma.media.deleteMany({ where: { id: "int-amb-public-pdf" } });
    }
  });

  it("refuses a product that does not exist", async () => {
    await expect(ambassadors.admin((admin) => admin.save(actor, null, input(["missing-product"])))).rejects.toMatchObject({ code: "AMBASSADOR_INVALID" });
  });
});
