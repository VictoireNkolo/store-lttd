import { withTestDatabase } from "./content-db";

// Rows created by the trash specs carry these prefixes; global-setup removes them before each run.
export const E2E_TRASH_PREFIX = "corbeille-e2e";

type Fixture = { id: string; name: string };
export type TrashedFixtures = { campaign: Fixture; invalidCampaign: Fixture; zone: Fixture; page: Fixture; partner: Fixture; ambassador: Fixture; award: Fixture };

// One deleted item of each module, named after the run so that each project finds its own in the shared list:
// a valid enabled campaign, an enabled campaign that fails the form checks, a published zone, a page that had been
// published, a published partner, a published ambassador without image rights, and a draft award.
export async function givenTrashedItems(suffix: string): Promise<TrashedFixtures> {
  const deletedAt = new Date();
  const name = (label: string) => `Corbeille E2E ${label} ${suffix}`;
  const slug = (label: string) => `${E2E_TRASH_PREFIX}-${label}-${suffix}`.toLowerCase();
  return withTestDatabase(async (prisma) => {
    const period = { startsAt: new Date("2026-12-01T00:00:00Z"), endsAt: new Date("2026-12-31T00:00:00Z") };
    const campaign = await prisma.campaign.create({
      data: { name: name("campagne"), slug: `flash-e2e-${slug("ok")}`, discountType: "percentage", value: 10, enabled: true, deletedAt, ...period },
    });
    const invalidCampaign = await prisma.campaign.create({
      data: { name: name("campagne invalide"), slug: `flash-e2e-${slug("invalid")}`, discountType: "percentage", value: 0, enabled: true, deletedAt, ...period },
    });
    const zone = await prisma.deliveryZone.create({ data: { name: `Zone E2E corbeille ${suffix}`, fee: 1_500, status: "published", deletedAt } });
    const content = { title: name("page"), lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null };
    const page = await prisma.page.create({
      data: { slug: slug("page"), kind: "institutional", title: content.title, status: "archived", statusBeforeDeletion: "published", published: content, publishedAt: deletedAt, deletedAt },
    });
    const category = await prisma.partnerCategory.findFirstOrThrow({ orderBy: { position: "asc" } });
    const partner = await prisma.partner.create({ data: { slug: slug("partner"), name: name("partenaire"), categoryId: category.id, status: "published", deletedAt } });
    const ambassador = await prisma.ambassador.create({ data: { slug: slug("ambassador"), name: name("ambassadeur"), status: "published", deletedAt } });
    const award = await prisma.award.create({ data: { slug: slug("award"), name: name("récompense"), year: 2026, status: "draft", deletedAt } });
    return {
      campaign: { id: campaign.id, name: campaign.name },
      invalidCampaign: { id: invalidCampaign.id, name: invalidCampaign.name },
      zone: { id: zone.id, name: zone.name },
      page: { id: page.id, name: content.title },
      partner: { id: partner.id, name: partner.name },
      ambassador: { id: ambassador.id, name: ambassador.name },
      award: { id: award.id, name: award.name },
    };
  });
}
