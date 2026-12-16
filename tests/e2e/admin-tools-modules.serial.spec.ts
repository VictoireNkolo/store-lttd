import { expect, test, type Page } from "@playwright/test";
import { expectFitsViewport, logInAs, whenInteractive } from "./support/admin";
import { anyMediaIds, uniqueSlug, withTestDatabase } from "./support/content-db";

const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text });
const REORDERED = "Ordre enregistré : il s'applique sur la vitrine.";

// The lists below are ordered as a whole (partners, slides, banners, menu entries): these specs run one after the
// other, so that no other test adds an item between the moment the page is read and the moment the order is saved.
test.describe("[BO-03] order by drag and drop and copies", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await logInAs(page, "admin", testInfo);
  });

  test("[BO-03.2] partners are reordered with the buttons and with the keyboard handle, and the order is saved at once", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("ord", testInfo.project.name);
    const first = `Zz1 ${suffix}`;
    const second = `Zz2 ${suffix}`;
    const positions = () =>
      withTestDatabase(async (prisma) => {
        const rows = await prisma.partner.findMany({ where: { name: { in: [first, second] } }, select: { name: true, position: true } });
        return Object.fromEntries(rows.map((row) => [row.name, row.position]));
      });
    await withTestDatabase(async (prisma) => {
      const category = await prisma.partnerCategory.findFirstOrThrow();
      await prisma.partner.create({ data: { slug: `${suffix}-1`, name: first, categoryId: category.id, status: "draft", position: 9000 } });
      await prisma.partner.create({ data: { slug: `${suffix}-2`, name: second, categoryId: category.id, status: "draft", position: 9001 } });
    });

    try {
      await page.goto("/admin/partenaires");
      await (await whenInteractive(page.getByRole("button", { name: `Monter ${second}` }))).click();
      await expect(toast(page, REORDERED)).toBeVisible();
      await expect.poll(async () => {
        const stored = await positions();
        return (stored[second] ?? 0) < (stored[first] ?? 0);
      }).toBe(true);

      await page.reload();
      const handle = await whenInteractive(page.getByRole("button", { name: new RegExp(`^Déplacer ${second}`) }));
      await handle.focus();
      await page.keyboard.press("Space");
      await page.waitForTimeout(250);
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(250);
      await page.keyboard.press("Space");
      await expect.poll(async () => {
        const stored = await positions();
        return (stored[first] ?? 0) < (stored[second] ?? 0);
      }).toBe(true);
      const journal = await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "partner.reordered" } }));
      expect(journal).toBeGreaterThanOrEqual(2);
      await expectFitsViewport(page);
    } finally {
      await withTestDatabase((prisma) => prisma.partner.deleteMany({ where: { name: { in: [first, second] } } }));
    }
  });

  test("[BO-03.2] the slides, the banners of a placement and the menu entries are reordered with the buttons", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("ord", testInfo.project.name);
    const [image] = await anyMediaIds(1);
    const slideTitles = [`Zz1 ${suffix}`, `Zz2 ${suffix}`];
    const bannerNames = [`Zz1 ${suffix}`, `Zz2 ${suffix}`];
    const entryLabels = [`Zz1 ${suffix}`, `Zz2 ${suffix}`];
    await withTestDatabase(async (prisma) => {
      for (const [index, title] of slideTitles.entries()) await prisma.heroSlide.create({ data: { title, imageId: image as string, position: 9000 + index, status: "published" } });
      for (const [index, name] of bannerNames.entries()) await prisma.banner.create({ data: { name, placement: "store", imageId: image as string, position: 9000 + index, status: "published" } });
      for (const [index, label] of entryLabels.entries()) await prisma.menuEntry.create({ data: { label, placement: "footerHelp", targetKind: "url", targetValue: "/contact", position: 9000 + index } });
    });

    try {
      for (const [path, second, read] of [
        ["/admin/accueil?onglet=slides", slideTitles[1] as string, () => withTestDatabase((prisma) => prisma.heroSlide.findMany({ where: { title: { in: slideTitles } }, select: { title: true, position: true } }))],
        ["/admin/accueil?onglet=bannieres", bannerNames[1] as string, () => withTestDatabase(async (prisma) => (await prisma.banner.findMany({ where: { name: { in: bannerNames } }, select: { name: true, position: true } })).map((row) => ({ title: row.name, position: row.position })))],
        ["/admin/menus", entryLabels[1] as string, () => withTestDatabase(async (prisma) => (await prisma.menuEntry.findMany({ where: { label: { in: entryLabels } }, select: { label: true, position: true } })).map((row) => ({ title: row.label, position: row.position })))],
      ] as const) {
        await page.goto(path);
        await (await whenInteractive(page.getByRole("button", { name: `Monter ${second}` }))).click();
        await expect(toast(page, REORDERED)).toBeVisible();
        await expect.poll(async () => {
          const rows = await read();
          const positionOf = (title: string) => rows.find((row) => row.title === title)?.position ?? 0;
          return positionOf(second) < positionOf(second.replace("Zz2", "Zz1"));
        }).toBe(true);
        await expectFitsViewport(page);
      }
    } finally {
      await withTestDatabase(async (prisma) => {
        await prisma.heroSlide.deleteMany({ where: { title: { in: slideTitles } } });
        await prisma.banner.deleteMany({ where: { name: { in: bannerNames } } });
        await prisma.menuEntry.deleteMany({ where: { label: { in: entryLabels } } });
      });
    }
  });

  test("[BO-03.6] a slide and a banner are copied as drafts, named '(copie)', and the source is named in the journal", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("cp", testInfo.project.name);
    const [image] = await anyMediaIds(1);
    const slideTitle = `Rentrée ${suffix}`;
    const bannerName = `Soldes ${suffix}`;
    const slide = await withTestDatabase(async (prisma) => {
      await prisma.banner.create({ data: { name: bannerName, placement: "sales", imageId: image as string, position: 9100, status: "published" } });
      return prisma.heroSlide.create({ data: { title: slideTitle, imageId: image as string, position: 9100, status: "published" } });
    });

    try {
      await page.goto("/admin/accueil?onglet=slides");
      const slidePanel = page.locator("details").filter({ hasText: slideTitle }).first();
      await slidePanel.locator("summary").click();
      await (await whenInteractive(slidePanel.getByRole("button", { name: `Dupliquer : ${slideTitle}` }))).click();
      await expect(toast(page, "Copie créée en brouillon")).toBeVisible();
      const copy = await withTestDatabase((prisma) => prisma.heroSlide.findFirstOrThrow({ where: { title: `${slideTitle} (copie)` }, select: { id: true, status: true, imageId: true } }));
      expect(copy).toMatchObject({ status: "draft", imageId: image });
      expect(await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "heroSlide.duplicated", entityId: copy.id } }))).toBe(1);
      await expect(page.locator("details").filter({ hasText: `${slideTitle} (copie)` }).first()).toContainText("Brouillon");

      await page.goto("/admin/accueil?onglet=bannieres");
      const bannerPanel = page.locator("details").filter({ hasText: bannerName }).first();
      await bannerPanel.locator("summary").click();
      await (await whenInteractive(bannerPanel.getByRole("button", { name: `Dupliquer : ${bannerName}` }))).click();
      await expect(toast(page, "Copie créée en brouillon")).toBeVisible();
      const bannerCopy = await withTestDatabase((prisma) => prisma.banner.findFirstOrThrow({ where: { name: `${bannerName} (copie)` }, select: { status: true, placement: true } }));
      expect(bannerCopy).toMatchObject({ status: "draft", placement: "sales" });
      await expectFitsViewport(page);

      // A copy whose picture is gone is refused, and nothing is created.
      await withTestDatabase((prisma) => prisma.heroSlide.update({ where: { id: slide.id }, data: { imageId: "missing-media" } }));
      await page.goto("/admin/accueil?onglet=slides");
      const brokenPanel = page.locator("details").filter({ hasText: slideTitle }).first();
      await brokenPanel.locator("summary").click();
      await (await whenInteractive(brokenPanel.getByRole("button", { name: `Dupliquer : ${slideTitle}` }))).click();
      await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
      expect(await withTestDatabase((prisma) => prisma.heroSlide.count({ where: { title: `${slideTitle} (copie)` } }))).toBe(1);
    } finally {
      await withTestDatabase(async (prisma) => {
        await prisma.heroSlide.deleteMany({ where: { title: { startsWith: slideTitle } } });
        await prisma.banner.deleteMany({ where: { name: { startsWith: bannerName } } });
      });
    }
  });
});
