import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { accountOf, deletePostsByTitle, firstPublishedProduct, resetShareSettings, setAccount } from "./support/social";

// These specs change the accounts and the share settings, which every storefront page reads: they run alone.
async function openAccount(page: Page, network: string) {
  await page.goto("/admin/reseaux?onglet=comptes");
  const panel = page.locator(`[data-account="${network}"] details`);
  await panel.locator("summary").click();
  return panel;
}

test.describe("brand accounts", () => {
  test.afterEach(async () => {
    await setAccount("instagram", { url: "", name: "", showOnSite: true });
  });

  test("[BO-08.5] an address entered in the admin shows the icon on the storefront, an empty one removes it", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const panel = await openAccount(page, "instagram");
    await whenInteractive(panel.getByRole("button", { name: "Enregistrer le compte" }));
    await panel.getByLabel("Nom du compte").fill("LTDD Officiel");
    await panel.getByLabel("Adresse du profil").fill("https://www.instagram.com/ltdd.officiel/");
    await panel.getByRole("button", { name: "Enregistrer le compte" }).click();
    await expect(panel.page().getByRole("status").filter({ hasText: "Compte enregistré." })).toBeVisible();

    await page.goto("/");
    const icon = page.locator("footer").getByRole("link", { name: /Suivre LTDD sur Instagram/ });
    await expect(icon).toHaveAttribute("href", "https://www.instagram.com/ltdd.officiel/");
    await expect(icon).toHaveAttribute("target", "_blank");
    await expectNoHorizontalScroll(page);

    const reopened = await openAccount(page, "instagram");
    await reopened.getByLabel("Adresse du profil").fill("");
    await reopened.getByRole("button", { name: "Enregistrer le compte" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Compte enregistré." })).toBeVisible();
    await page.goto("/");
    await expect(page.locator("footer").getByRole("link", { name: /Suivre LTDD sur Instagram/ })).toHaveCount(0);
  });

  test("[BO-08.5] an address that is not http(s) is refused", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const panel = await openAccount(page, "instagram");
    await whenInteractive(panel.getByRole("button", { name: "Enregistrer le compte" }));
    await panel.getByLabel("Adresse du profil").fill("javascript:alert(1)");
    await panel.getByRole("button", { name: "Enregistrer le compte" }).click();
    await expect(panel.getByText("L'adresse doit commencer par http:// ou https://.")).toBeVisible();
    expect((await accountOf("instagram")).url).toBe("");
  });

  test("the channel block « La chaîne LTDD » appears in the footer once its address is set", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    try {
      const panel = await openAccount(page, "whatsappChannel");
      await whenInteractive(panel.getByRole("button", { name: "Enregistrer le compte" }));
      await panel.getByLabel("Adresse du profil").fill("https://whatsapp.com/channel/ltdd");
      await panel.getByRole("button", { name: "Enregistrer le compte" }).click();
      await expect(panel.page().getByRole("status").filter({ hasText: "Compte enregistré." })).toBeVisible();

      await page.goto("/");
      const block = page.locator("footer").getByRole("region", { name: "La chaîne LTDD" });
      await expect(block.getByRole("link", { name: /Rejoindre la chaîne/ })).toHaveAttribute("href", "https://whatsapp.com/channel/ltdd");
      await expect(block.getByRole("link", { name: /Rejoindre la chaîne/ })).toHaveAttribute("target", "_blank");
    } finally {
      const panel = await openAccount(page, "whatsappChannel");
      await panel.getByLabel("Adresse du profil").fill("");
      await panel.getByRole("button", { name: "Enregistrer le compte" }).click();
      await expect(panel.page().getByRole("status").filter({ hasText: "Compte enregistré." })).toBeVisible();
    }
  });

  test("[D11] « Connecter » only tells that the direct connection is pending: accessible dialog, Escape, focus back", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const panel = await openAccount(page, "facebook");
    const connect = panel.getByRole("button", { name: "Connecter Facebook" });
    await whenInteractive(connect);
    await expect(connect).toBeVisible();
    await connect.click();
    const dialog = page.getByRole("dialog", { name: "Connexion directe" });
    await expect(dialog).toContainText("Fonctionnalité en attente : la connexion directe sera activée dès que l'application Meta et les comptes officiels seront fournis.");
    await expect(dialog.getByRole("button", { name: "Fermer" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(connect).toBeFocused();

    await page.goto("/admin/reseaux?onglet=comptes");
    await page.locator('[data-account="x"] details summary').click();
    await expect(page.locator('[data-account="x"]').getByRole("button", { name: /Connecter/ })).toHaveCount(0);
  });

  test("[BO-02] the Shop administrator reads the accounts, the Editor does not see the tab", async ({ page, request }, testInfo) => {
    const anonymous = await request.get("/api/social/posts/none/visual?format=square");
    expect(anonymous.status()).toBe(401);

    await logInAs(page, "shop", testInfo);
    const panel = await openAccount(page, "facebook");
    await expect(panel.getByLabel("Adresse du profil")).toBeDisabled();
    await expect(panel.getByRole("button", { name: "Enregistrer le compte" })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: /Connecter/ })).toHaveCount(0);
  });

  test("[BO-02] the Editor reaches the share settings but not the accounts", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    await page.goto("/admin/reseaux");
    await expect(page.getByRole("navigation", { name: "Sections des réseaux sociaux" }).getByRole("link", { name: "Comptes" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Sections des réseaux sociaux" }).getByRole("link", { name: "Partage" })).toBeVisible();
    await page.goto("/admin/reseaux?onglet=comptes");
    await expect(page.locator("[data-account]")).toHaveCount(0);
  });
});

test.describe("share settings", () => {
  test.describe.configure({ timeout: 90_000 });
  // The storefront reads the settings through a cache that only the admin actions invalidate: the defaults are put
  // back through the screen, not through the database.
  test.afterEach(async ({ page }) => {
    await page.goto("/admin/reseaux?onglet=partage");
    const save = page.getByRole("button", { name: "Enregistrer le partage" });
    await whenInteractive(save);
    await page.getByLabel("Hashtags par défaut").fill("#LTDD #LeTempsDeDieu");
    for (const [channel, position] of [["native", "1"], ["whatsapp", "2"], ["facebook", "3"], ["x", "4"], ["telegram", "5"], ["copy", "4"]] as const) {
      const box = page.locator(`input[name="channel_${channel}"]`);
      if (channel === "x" || channel === "telegram") await box.uncheck();
      else await box.check();
      await page.locator(`input[name="position_${channel}"]`).fill(position);
    }
    await save.click();
    await expect(page.getByText("Réglages du partage enregistrés.")).toBeVisible();
    await resetShareSettings();
  });

  test("[BO-08.4] [FO-08.2] [FO-08.6] the former hashtag is refused; new channels, order and hashtags reach the storefront", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/reseaux?onglet=partage");
    const save = page.getByRole("button", { name: "Enregistrer le partage" });
    await whenInteractive(save);

    await page.getByLabel("Hashtags par défaut").fill("#LTDD #ToujoursBienTravaillerEtAttendre");
    await save.click();
    await expect(page.getByText("Cet ancien hashtag n'est plus utilisé : retirez-le.")).toBeVisible();

    await page.getByLabel("Hashtags par défaut").fill("#LTDD #Test");
    await expect(page.locator("[data-preview-channel]").first()).toContainText("#LTDD #Test");
    await page.locator('input[name="channel_facebook"]').uncheck();
    await page.locator('input[name="channel_x"]').check();
    await page.locator('input[name="position_copy"]').fill("1");
    await page.locator('input[name="position_whatsapp"]').fill("2");
    await page.locator('input[name="position_x"]').fill("3");
    await save.click();
    await expect(page.getByText("Réglages du partage enregistrés.")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.addInitScript(() => {
      (window as unknown as { shared: unknown[] }).shared = [];
      navigator.share = async (data) => {
        (window as unknown as { shared: unknown[] }).shared.push(data);
      };
    });
    await page.goto("/store");
    const card = page.locator("article").filter({ has: page.locator("[data-share-button]") }).first();
    await whenInteractive(card.locator("[data-share-button]"));
    if (testInfo.project.name.endsWith("390")) {
      await card.locator("[data-share-button]").click();
      const data = await page.evaluate(() => (window as unknown as { shared: { text: string }[] }).shared[0]);
      expect(data?.text).toContain("#LTDD #Test");
      expect(data?.text.toLowerCase()).not.toContain("toujoursbientravailleretattendre");
    } else {
      await card.locator("[data-share-button]").click();
      await expect(card.locator("[data-share-channel]")).toHaveText(["Copier le lien", "WhatsApp", "X"]);
    }
  });
});

test.describe("manual publications", () => {
  test.describe.configure({ timeout: 90_000 });
  const title = "E2E publication manuelle";
  test.beforeEach(async () => deletePostsByTitle(title));
  test.afterEach(async () => deletePostsByTitle(title));

  test("[BO-08.3] prepare from a product, copy the ready text, download the three visuals, mark published, see it in the calendar", async ({ page, context }, testInfo) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const product = await firstPublishedProduct();
    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/reseaux?onglet=publications&produit=${product.id}`);

    const creation = page.locator("details[open]").filter({ hasText: "Nouvelle publication" });
    const create = creation.getByRole("button", { name: "Créer la publication" });
    await whenInteractive(create);
    await expect(creation.getByLabel("Titre interne")).toHaveValue(product.name);
    await expect(creation.getByLabel("Texte commun")).toHaveValue(new RegExp(`${product.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*\\{lien\\}.*#LTDD #LeTempsDeDieu`));
    await creation.getByLabel("Titre interne").fill(title);
    await creation.getByLabel("Facebook", { exact: true }).check();
    await creation.getByLabel("Instagram", { exact: true }).check();
    await creation.getByLabel("Date et heure prévues").fill("2027-01-20T10:30");
    await create.click();
    await expect(page.getByRole("status").filter({ hasText: "Publication enregistrée." })).toBeVisible();

    await page.goto("/admin/reseaux?onglet=publications");
    const post = page.locator("[data-post]").filter({ hasText: title });
    await post.locator("summary").click();
    const facebook = post.locator('[data-post-network="facebook"]');
    await expect(facebook).toContainText(`/store/produit/${product.slug}?utm_source=facebook&utm_medium=partage&utm_campaign=publication`);
    await expect(facebook).not.toContainText("{lien}");
    await expect(post.locator('[data-post-network="instagram"]')).toContainText("utm_source=instagram");

    await facebook.getByRole("button", { name: "Copier le texte" }).click();
    await expect(facebook.getByText("Texte copié")).toBeVisible();

    for (const [format, label] of [["square", "Carré 1080 × 1080"], ["portrait", "Portrait 1080 × 1350"], ["story", "Story 1080 × 1920"]] as const) {
      const link = post.getByRole("link", { name: label });
      await expect(link).toHaveAttribute("href", new RegExp(`/visual\\?format=${format}$`));
      const response = await page.request.get((await link.getAttribute("href")) ?? "");
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/jpeg");
      expect((await response.body()).length).toBeGreaterThan(1000);
    }

    await facebook.getByLabel("Lien de la publication (facultatif)").fill("https://www.facebook.com/ltdd/posts/1");
    await facebook.getByRole("button", { name: "Marquer comme publiée sur Facebook" }).click();
    // The form disappears with the update: the network now shows its "Publiée" status.
    await expect(facebook.getByText("Publiée", { exact: true })).toBeVisible();
    await page.reload();
    await post.locator("summary").click();
    await expect(post.locator('[data-post-network="facebook"]').getByText("Publiée", { exact: true })).toBeVisible();
    await expect(post.locator('[data-post-network="facebook"]').getByRole("link", { name: "https://www.facebook.com/ltdd/posts/1" })).toBeVisible();

    await page.goto("/admin/reseaux?onglet=calendrier&date=2027-01-20");
    await expect(page.locator('[data-day="2027-01-20"]')).toContainText(title);
    await page.goto("/admin/reseaux?onglet=calendrier&vue=week&date=2027-01-20&reseau=tiktok");
    await expect(page.locator('[data-day="2027-01-20"]')).not.toContainText(title);
    await expectNoHorizontalScroll(page);
  });

  test("a publication can be deleted after confirmation", async ({ page }, testInfo) => {
    const product = await firstPublishedProduct();
    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/reseaux?onglet=publications&produit=${product.id}`);
    const creation = page.locator("details[open]").filter({ hasText: "Nouvelle publication" });
    await whenInteractive(creation.getByRole("button", { name: "Créer la publication" }));
    await creation.getByLabel("Titre interne").fill(title);
    await creation.getByLabel("Facebook", { exact: true }).check();
    await creation.getByRole("button", { name: "Créer la publication" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Publication enregistrée." })).toBeVisible();

    await page.goto("/admin/reseaux?onglet=publications");
    const post = page.locator("[data-post]").filter({ hasText: title });
    await post.locator("summary").click();
    await whenInteractive(post.getByRole("button", { name: "Supprimer", exact: true }));
    await post.getByRole("button", { name: "Supprimer", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(post).toHaveCount(0);
  });
});

test.describe("statistics", () => {
  test("[BO-08 §4] the visits and the shares counted from the storefront are listed by network and channel", async ({ page, request, baseURL }, testInfo) => {
    const source = `e2estats${testInfo.project.name.replace(/\W/g, "")}`;
    const headers = { origin: baseURL ?? "", "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` };
    expect((await request.post("/api/visites", { headers, data: { source, medium: "partage", campaign: "produit" } })).status()).toBe(204);
    expect((await request.post("/api/partages", { headers, data: { type: "product", id: "e2e-product", channel: "telegram" } })).status()).toBe(204);
    expect((await request.post("/api/partages", { headers, data: { type: "basket", id: "x", channel: "telegram" } })).status()).toBe(204);
    expect((await request.post("/api/visites", { headers: { ...headers, origin: "https://evil.example" }, data: { source: "evil" } })).status()).toBe(403);

    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/reseaux?onglet=statistiques&periode=7");
    await expect(page.getByRole("table", { name: "Réseau d'origine" }).getByRole("row", { name: new RegExp(source) })).toBeVisible();
    await expect(page.getByRole("table", { name: "Partages par canal" }).getByRole("row", { name: /Telegram/ })).toBeVisible();
    await expect(page.getByRole("table", { name: "Réseau d'origine" }).getByRole("row", { name: /evil/ })).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });
});
