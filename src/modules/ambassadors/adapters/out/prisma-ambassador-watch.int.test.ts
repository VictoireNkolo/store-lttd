import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { MediaUsability } from "@/shared/kernel/media-references";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAmbassadorWatch } from "./prisma-ambassador-watch";

const NOW = new Date("2026-12-15T10:00:00Z");
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

describe("PrismaAmbassadorWatch against PostgreSQL [BO-04 §3]", () => {
  // What the media module tells about a file, read from the same table (the real reader is tested with the media adapters).
  const mediaReader: MediaUsability = {
    usabilityOf: async (ids) =>
      (await prisma.media.findMany({ where: { id: { in: ids } } })).map((row) => ({ id: row.id, hasAlt: true, kind: row.mime === "application/pdf" ? "pdf" : "image", private: row.folder === "consents" })),
  };
  const watch = () => new PrismaAmbassadorWatch(prisma, mediaReader);
  const media = (id: string, folder: "consents" | "other", mime: string) =>
    prisma.media.create({ data: { id, folder, mime, originalName: `${id}.bin`, sizeKb: 1, createdAt: NOW } });

  beforeEach(async () => {
    await prisma.ambassador.deleteMany();
    await prisma.media.deleteMany({ where: { id: { startsWith: "watch-" } } });
  });
  afterAll(async () => {
    await prisma.ambassador.deleteMany();
    await prisma.media.deleteMany({ where: { id: { startsWith: "watch-" } } });
    await prisma.$disconnect();
  });

  it("counts the published ambassadors whose image rights end within 30 days", async () => {
    await prisma.ambassador.create({ data: { slug: "soon", name: "Bientôt", status: "published", consentEndDate: inDays(10) } });
    await prisma.ambassador.create({ data: { slug: "later", name: "Plus tard", status: "published", consentEndDate: inDays(90) } });
    await prisma.ambassador.create({ data: { slug: "over", name: "Terminé", status: "published", consentEndDate: inDays(-2) } });
    await prisma.ambassador.create({ data: { slug: "draft", name: "Brouillon", status: "draft", consentEndDate: inDays(5) } });

    expect(await watch().watch(NOW)).toEqual([{ code: "expiringConsents", count: 1 }]);
  });

  it("[BO-06.5] reports the ambassadors whose consent document is not a PDF of the private folder, and leaves the others", async () => {
    await media("watch-private-pdf", "consents", "application/pdf");
    await media("watch-public-pdf", "other", "application/pdf");
    await media("watch-public-png", "other", "image/png");
    await prisma.ambassador.create({ data: { slug: "ok", name: "Conforme", status: "draft", consentDocumentId: "watch-private-pdf" } });
    await prisma.ambassador.create({ data: { slug: "old-pdf", name: "PDF public", status: "draft", consentDocumentId: "watch-public-pdf" } });
    await prisma.ambassador.create({ data: { slug: "old-png", name: "Scan", status: "draft", consentDocumentId: "watch-public-png" } });
    await prisma.ambassador.create({ data: { slug: "gone", name: "Fichier perdu", status: "draft", consentDocumentId: "watch-unknown" } });
    await prisma.ambassador.create({ data: { slug: "none", name: "Sans document", status: "draft" } });

    await prisma.ambassador.create({ data: { slug: "trashed", name: "En corbeille", status: "draft", consentDocumentId: "watch-public-png", deletedAt: NOW } });

    expect(await watch().watch(NOW)).toEqual([{ code: "consentsToRegularize", count: 4 }]);
  });
});
