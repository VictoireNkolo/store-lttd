import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPartnerWatch } from "./prisma-partner-watch";

async function clean() {
  await prisma.partner.deleteMany();
  await prisma.partnerCategory.deleteMany();
}

describe("PrismaPartnerWatch against PostgreSQL [BO-04 §3]", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("counts the published partners without logo or without link", async () => {
    const category = await prisma.partnerCategory.create({ data: { slug: "media", name: "Médias" } });
    const partner = (slug: string, overrides: object) => prisma.partner.create({ data: { slug, name: slug, categoryId: category.id, status: "published", ...overrides } });
    await partner("complete", { logoDarkId: "logo", link: "https://example.cm" });
    await partner("no-logo", { link: "https://example.cm" });
    await partner("no-link", { logoLightId: "logo" });
    await partner("draft", { status: "draft" });

    expect(await new PrismaPartnerWatch(prisma).watch()).toEqual([{ code: "partnersIncomplete", count: 2 }]);
  });
});
