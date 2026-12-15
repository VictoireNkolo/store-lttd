import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAmbassadorWatch } from "./prisma-ambassador-watch";

const NOW = new Date("2026-12-15T10:00:00Z");
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

describe("PrismaAmbassadorWatch against PostgreSQL [BO-04 §3]", () => {
  beforeEach(() => prisma.ambassador.deleteMany());
  afterAll(async () => {
    await prisma.ambassador.deleteMany();
    await prisma.$disconnect();
  });

  it("counts the published ambassadors whose image rights end within 30 days", async () => {
    await prisma.ambassador.create({ data: { slug: "soon", name: "Bientôt", status: "published", consentEndDate: inDays(10) } });
    await prisma.ambassador.create({ data: { slug: "later", name: "Plus tard", status: "published", consentEndDate: inDays(90) } });
    await prisma.ambassador.create({ data: { slug: "over", name: "Terminé", status: "published", consentEndDate: inDays(-2) } });
    await prisma.ambassador.create({ data: { slug: "draft", name: "Brouillon", status: "draft", consentEndDate: inDays(5) } });

    expect(await new PrismaAmbassadorWatch(prisma).watch(NOW)).toEqual([{ code: "expiringConsents", count: 1 }]);
  });
});
