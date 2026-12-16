import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, partners } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import type { PartnerInput } from "../../application/partner";

const actor = { userId: "user-1" };

async function reset(): Promise<void> {
  await prisma.partner.deleteMany();
  await prisma.partnerCategory.deleteMany();
  await prisma.auditLogEntry.deleteMany();
}

function input(categoryId: string, overrides: Partial<PartnerInput> = {}): PartnerInput {
  return { name: "CRTV", slug: "crtv", acronym: "CRTV", categoryId, role: "Partenaire communication", description: "Radio et télévision.", logoDarkId: null, logoLightId: null, link: null, openInNewTab: true, showOnHome: true, showOnPage: true, startsAt: null, endsAt: null, status: "published", ...overrides };
}

describe("partner adapters against PostgreSQL", () => {
  beforeEach(reset);
  afterAll(async () => {
    await reset();
    await disconnect();
  });

  it("[BO-06 §4] counts the partners in the trash too, so that a category they point at can not be deleted", async () => {
    const category = await partners.admin((admin) => admin.saveCategory(actor, null, { slug: "medias", name: "Médias" }));
    const saved = await partners.admin((admin) => admin.save(actor, null, input(category.id)));
    await partners.admin((admin) => admin.remove(actor, saved.id));

    await expect(partners.admin((admin) => admin.removeCategory(actor, category.id))).rejects.toMatchObject({ code: "PARTNER_CATEGORY_IN_USE_TRASHED", count: 1, trashed: 1 });
    expect(await prisma.partnerCategory.count({ where: { id: category.id } })).toBe(1);
  });

  it("[BO-03.2] writes a new order inside the transaction of the action: a failure after it leaves the order as it was", async () => {
    const category = await partners.admin((admin) => admin.saveCategory(actor, null, { slug: "medias", name: "Médias" }));
    const first = await partners.admin((admin) => admin.save(actor, null, input(category.id)));
    const second = await partners.admin((admin) => admin.save(actor, null, input(category.id, { name: "Canal 2", slug: "canal-2" })));

    await expect(
      partners.admin(async (admin) => {
        await admin.reorder(actor, [second.id, first.id]);
        throw new Error("the action failed after the order was written");
      }),
    ).rejects.toThrow("failed after");

    expect((await partners.queries.list({})).map((partner) => partner.id)).toEqual([first.id, second.id]);
  });

  it("[BO-06.4] saves, orders, hides and deletes partners, and the public port follows", async () => {
    const media = await partners.admin((admin) => admin.saveCategory(actor, null, { slug: "medias", name: "Médias" }));
    const first = await partners.admin((admin) => admin.save(actor, null, input(media.id)));
    const second = await partners.admin((admin) => admin.save(actor, null, input(media.id, { name: "Canal 2", slug: "canal-2" })));

    expect((await partners.published.forPage()).map((partner) => partner.slug)).toEqual(["crtv", "canal-2"]);
    await partners.admin((admin) => admin.reorder(actor, [second.id, first.id]));
    expect((await partners.published.forPage()).map((partner) => partner.slug)).toEqual(["canal-2", "crtv"]);

    await partners.admin((admin) => admin.save(actor, first.id, input(media.id, { status: "hidden" })));
    expect((await partners.published.forHome()).map((partner) => partner.slug)).toEqual(["canal-2"]);
    await partners.admin((admin) => admin.remove(actor, second.id));
    expect(await partners.published.hasPagePartners()).toBe(false);
    expect(await prisma.auditLogEntry.count({ where: { module: "partners" } })).toBeGreaterThanOrEqual(5);
  });

  it("[FO-07.4] a partner whose end date has passed is not served, and the types offered follow the partners shown", async () => {
    const tech = await partners.admin((admin) => admin.saveCategory(actor, null, { slug: "tech", name: "Technologie" }));
    const music = await partners.admin((admin) => admin.saveCategory(actor, null, { slug: "musique", name: "Musique" }));
    await partners.admin((admin) => admin.save(actor, null, input(tech.id, { name: "Crina", slug: "crina" })));
    await partners.admin((admin) => admin.save(actor, null, input(music.id, { name: "Bex", slug: "bex", endsAt: new Date("2020-01-01T00:00:00Z") })));

    expect((await partners.published.forPage()).map((partner) => partner.slug)).toEqual(["crina"]);
    expect(await partners.published.typesOnPage()).toEqual([{ slug: "tech", name: "Technologie" }]);
    expect((await partners.published.forPage({ typeSlug: "musique" })).length).toBe(0);
  });

  it("keeps a deleted partner's slug reserved and refuses to delete a category in use", async () => {
    const tech = await partners.admin((admin) => admin.saveCategory(actor, null, { slug: "tech", name: "Technologie" }));
    const saved = await partners.admin((admin) => admin.save(actor, null, input(tech.id)));
    await expect(partners.admin((admin) => admin.removeCategory(actor, tech.id))).rejects.toMatchObject({ code: "PARTNER_CATEGORY_IN_USE" });
    await partners.admin((admin) => admin.remove(actor, saved.id));
    await expect(partners.admin((admin) => admin.save(actor, null, input(tech.id)))).rejects.toMatchObject({ code: "PARTNER_SLUG_TAKEN" });
  });
});
