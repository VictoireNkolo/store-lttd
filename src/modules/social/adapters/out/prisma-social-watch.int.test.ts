import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaSocialWatch } from "./prisma-social-watch";

const NOW = new Date("2026-12-15T10:00:00Z");

async function post(title: string, statusByNetwork: object, scheduledAt: Date | null = null) {
  await prisma.socialPost.create({ data: { title, networks: ["facebook"], texts: {}, statusByNetwork, authorId: "user-1", scheduledAt } });
}

describe("PrismaSocialWatch against PostgreSQL [BO-04 §3]", () => {
  beforeEach(() => prisma.socialPost.deleteMany());
  afterAll(async () => {
    await prisma.socialPost.deleteMany();
    await prisma.$disconnect();
  });

  it("counts the scheduled posts and the posts that failed on a network", async () => {
    await post("Programmée", { facebook: { status: "scheduled" } }, new Date("2026-12-20T10:00:00Z"));
    await post("Échec", { facebook: { status: "failed" }, instagram: { status: "published" } });
    await post("Publiée", { facebook: { status: "published" } });
    await post("Brouillon", { facebook: { status: "draft" } });

    expect(await new PrismaSocialWatch(prisma).watch(NOW)).toEqual([
      { code: "scheduledPosts", count: 1 },
      { code: "failedPosts", count: 1 },
    ]);
  });

  it("does not count a scheduled post whose date is past", async () => {
    await post("Passée", { facebook: { status: "scheduled" } }, new Date("2026-12-01T10:00:00Z"));

    expect(await new PrismaSocialWatch(prisma).watch(NOW)).toEqual([]);
  });
});
