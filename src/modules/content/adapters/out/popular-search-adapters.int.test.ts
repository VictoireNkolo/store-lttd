import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { contentAdmin, disconnect } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";

const actor = { userId: "integration-user" };

async function clean() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.popularSearch.deleteMany();
}

describe("popular searches against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("[BO-07.8] stores terms in order, moves them and journals every write", async () => {
    await contentAdmin.popularSearchWrite((admin) => admin.add(actor, "Hoodie"));
    await contentAdmin.popularSearchWrite((admin) => admin.add(actor, "Sacoche"));
    const casquette = await contentAdmin.popularSearchWrite((admin) => admin.add(actor, "Casquette"));

    await contentAdmin.popularSearchWrite((admin) => admin.move(actor, casquette, "up"));

    expect((await contentAdmin.popularSearches.list()).map((row) => row.term)).toEqual(["Hoodie", "Casquette", "Sacoche"]);
    expect(await prisma.auditLogEntry.count({ where: { action: { startsWith: "popularSearch." } } })).toBe(4);
  });

  it("[BO-07.8] refuses a duplicate ignoring case and accents, and lets a term change its own case", async () => {
    const id = await contentAdmin.popularSearchWrite((admin) => admin.add(actor, "Écharpe"));

    await expect(contentAdmin.popularSearchWrite((admin) => admin.add(actor, "echarpe"))).rejects.toMatchObject({ reason: "duplicate" });
    await contentAdmin.popularSearchWrite((admin) => admin.rename(actor, id, "ÉCHARPE"));

    expect((await prisma.popularSearch.findMany()).map((row) => row.term)).toEqual(["ÉCHARPE"]);
  });

  it("[BO-07.8] keeps the journal of a removal with the term as it was", async () => {
    const id = await contentAdmin.popularSearchWrite((admin) => admin.add(actor, "Hoodie"));

    await contentAdmin.popularSearchWrite((admin) => admin.remove(actor, id));

    expect(await prisma.popularSearch.count()).toBe(0);
    const entry = await prisma.auditLogEntry.findFirst({ where: { action: "popularSearch.deleted" } });
    expect(entry?.before).toMatchObject({ term: "Hoodie" });
  });
});
