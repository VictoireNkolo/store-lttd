import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaContentDashboard } from "./prisma-content-dashboard";

const NOW = new Date("2026-12-15T10:00:00Z");

async function clean() {
  await prisma.homeSection.deleteMany();
  await prisma.heroSlide.deleteMany();
  await prisma.announcementMessage.deleteMany();
  await prisma.page.deleteMany();
}

describe("PrismaContentDashboard against PostgreSQL [BO-04 §3]", () => {
  const dashboard = new PrismaContentDashboard(prisma);
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("sums up the home: active sections, slides and announcement showing now", async () => {
    await prisma.homeSection.createMany({ data: [{ key: "hero", enabled: true }, { key: "story", enabled: true }, { key: "sales", enabled: false }] });
    await prisma.heroSlide.createMany({
      data: [
        { title: "Visible", status: "published" },
        { title: "Brouillon", status: "draft" },
        { title: "Terminée", status: "published", endsAt: new Date("2026-12-01T00:00:00Z") },
        { title: "À venir", status: "published", startsAt: new Date("2026-12-20T00:00:00Z") },
      ],
    });
    await prisma.announcementMessage.create({ data: { text: "Livraison offerte", status: "published" } });

    expect(await dashboard.glance(NOW)).toEqual({ totalSections: 3, activeSections: 2, publishedSlides: 1, announcementShown: true });
  });

  it("shows no announcement when none is published", async () => {
    await prisma.announcementMessage.create({ data: { text: "Brouillon", status: "draft" } });

    expect((await dashboard.glance(NOW)).announcementShown).toBe(false);
  });

  it("counts the pages in draft", async () => {
    await prisma.page.create({ data: { slug: "a", kind: "institutional", title: "A", status: "draft" } });
    await prisma.page.create({ data: { slug: "b", kind: "institutional", title: "B", status: "published" } });
    await prisma.page.create({ data: { slug: "c", kind: "institutional", title: "C", status: "draft", deletedAt: NOW } });

    expect(await dashboard.watch()).toEqual([{ code: "draftPages", count: 1 }]);
  });
});
