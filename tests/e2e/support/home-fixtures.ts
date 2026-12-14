import type { APIRequestContext } from "@playwright/test";
import { anyMediaIds, withTestDatabase } from "./content-db";

export const SALES_SLUG = "soldes-fin-annee";
export const FIXTURE_PREFIX = "e2e-home";
const DAY = 86_400_000;

type SalesState = {
  startsAt: Date;
  endsAt: Date;
  enabled: boolean;
  intro: string;
  showCountdown: boolean;
  showInMenu: boolean;
  showInAnnouncementBar: boolean;
  announcementText: string;
  bannerId: string | null;
  mobileBannerId: string | null;
};

// The seeded campaign is the only one of the E2E database: its state is saved, changed for a test, then restored.
export async function saveSalesState(): Promise<SalesState> {
  return withTestDatabase(async (prisma) => {
    const row = await prisma.campaign.findUniqueOrThrow({ where: { slug: SALES_SLUG } });
    const { startsAt, endsAt, enabled, intro, showCountdown, showInMenu, showInAnnouncementBar, announcementText, bannerId, mobileBannerId } = row;
    return { startsAt, endsAt, enabled, intro, showCountdown, showInMenu, showInAnnouncementBar, announcementText, bannerId, mobileBannerId };
  });
}

export async function setSalesState(state: Partial<SalesState>): Promise<void> {
  await withTestDatabase((prisma) => prisma.campaign.update({ where: { slug: SALES_SLUG }, data: state }));
}

// A campaign running now, with everything the storefront can show (banner, countdown, menu entry, announcement).
export async function runSalesNow(announcementText: string): Promise<void> {
  const [banner, mobileBanner] = await anyMediaIds(2);
  await setSalesState({
    startsAt: new Date(Date.now() - DAY),
    endsAt: new Date(Date.now() + 3 * DAY),
    enabled: true,
    intro: "Introduction des soldes E2E",
    showCountdown: true,
    showInMenu: true,
    showInAnnouncementBar: true,
    announcementText,
    bannerId: banner ?? null,
    mobileBannerId: mobileBanner ?? null,
  });
}

export async function endSalesYesterday(): Promise<void> {
  await setSalesState({ startsAt: new Date(Date.now() - 3 * DAY), endsAt: new Date(Date.now() - DAY) });
}

// The shell and the home are cached: the scheduled task of the campaigns refreshes them (docs/commun/01 §7).
export async function refreshCampaignPages(request: APIRequestContext): Promise<void> {
  const response = await request.post("/api/cron/campaigns", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  if (!response.ok()) throw new Error(`The campaigns refresh answered ${response.status()}.`);
}

export type HomeFixtures = { expiredAmbassador: string; validAmbassadors: string[]; award: string; partnerWithLink: string; partnerWithoutLink: { name: string; slug: string } };

// Published content for the sections VII, VIII and X, with one ambassador whose rights ended (never shown).
export async function createHomeFixtures(tag: string): Promise<HomeFixtures> {
  const [portrait, photo] = await anyMediaIds(2);
  const slug = (name: string) => `${FIXTURE_PREFIX}-${tag}-${name}`;
  const day = 86_400_000;
  return withTestDatabase(async (prisma) => {
    const category = await prisma.partnerCategory.findFirstOrThrow();
    const ambassador = (name: string, consentEndDate: Date) =>
      prisma.ambassador.create({
        data: {
          slug: slug(name),
          name: `Ambassadeur ${name}`,
          nickname: `Pseudo ${name}`,
          lookCaption: `Look ${name}`,
          portraitId: portrait ?? null,
          status: "published",
          showOnHome: true,
          consentDate: new Date(Date.now() - 30 * day),
          consentEndDate,
        },
      });
    const valid = [await ambassador("alpha", new Date(Date.now() + 90 * day)), await ambassador("beta", new Date(Date.now() + 90 * day))];
    const expired = await ambassador("expire", new Date(Date.now() - day));
    const award = await prisma.award.create({
      data: { slug: slug("award"), name: `Récompense ${tag}`, event: "Événement E2E", organizer: "Organisateur E2E", year: 2021, month: 6, location: "Yaoundé", photoId: photo ?? null, status: "published", showOnHome: true },
    });
    const partner = (name: string, link: string | null) =>
      prisma.partner.create({
        data: { slug: slug(name), name: `Partenaire ${name} ${tag}`, acronym: "", categoryId: category.id, link, status: "published", showOnHome: true, position: -1 },
      });
    const withLink = await partner("lien", "https://example.org/partenaire-e2e");
    const withoutLink = await partner("sanslien", null);
    return { expiredAmbassador: expired.name, validAmbassadors: valid.map((item) => item.slug), award: award.name, partnerWithLink: withLink.name, partnerWithoutLink: { name: withoutLink.name, slug: withoutLink.slug } };
  });
}

export async function deleteHomeFixtures(): Promise<void> {
  await withTestDatabase(async (prisma) => {
    await prisma.ambassador.deleteMany({ where: { slug: { startsWith: FIXTURE_PREFIX } } });
    await prisma.award.deleteMany({ where: { slug: { startsWith: FIXTURE_PREFIX } } });
    await prisma.partner.deleteMany({ where: { slug: { startsWith: FIXTURE_PREFIX } } });
  });
}
