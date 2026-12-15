import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaMediaLifecycle } from "./prisma-media-lifecycle";

const aMedia = (id: string) => ({ id, originalName: `${id}.png`, mime: "image/png", sizeKb: 10 });

describe("PrismaMediaLifecycle against PostgreSQL", () => {
  const lifecycle = new PrismaMediaLifecycle(prisma);
  beforeEach(() => prisma.media.deleteMany());
  afterAll(async () => {
    await prisma.media.deleteMany();
    await prisma.$disconnect();
  });

  it("pages through the media by identifier, with their state", async () => {
    await prisma.media.createMany({ data: ["c", "a", "b"].map(aMedia) });

    const first = await lifecycle.page(null, 2);
    expect(first.map((state) => state.id)).toEqual(["a", "b"]);
    expect(first[0]).toEqual({ id: "a", seenUsed: false, orphanedSince: null });
    expect((await lifecycle.page("b", 2)).map((state) => state.id)).toEqual(["c"]);
  });

  it("marks a media used, then orphaned, keeps the first orphan date, and forgets it when the media is used again", async () => {
    await prisma.media.create({ data: aMedia("m") });
    const first = new Date("2026-12-01T00:00:00Z");

    await lifecycle.markUsed(["m"], first);
    await lifecycle.markOrphaned(["m"], new Date("2026-12-05T00:00:00Z"));
    await lifecycle.markOrphaned(["m"], new Date("2026-12-09T00:00:00Z"));
    expect((await lifecycle.page(null, 10))[0]).toEqual({ id: "m", seenUsed: true, orphanedSince: new Date("2026-12-05T00:00:00Z") });

    await lifecycle.markUsed(["m"], new Date("2026-12-10T00:00:00Z"));
    expect((await lifecycle.page(null, 10))[0]).toEqual({ id: "m", seenUsed: true, orphanedSince: null });
  });
});
