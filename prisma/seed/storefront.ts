import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_HOME_SETTINGS, HOME_SECTION_KEYS, type HomeSectionKey } from "../../src/modules/content/application/home-content";
import { searchTermKey } from "../../src/modules/content/application/popular-searches";

// Storefront contents (lots 7, 8, 11): menus, footer, home sections, slides, announcements, banners, reassurance
// and home settings, from maquette/data/contenus.json with the entries the mock-up shows. Existing rows are never
// overwritten: a table that already has rows is left alone, so an administrator's changes survive a new seed.

type Source = {
  accueil: {
    slides: { titre: string; texte: string; bouton: string; lien: string; image: string; ordre: number }[];
    bandeau: { texte: string; lien: string; couleur: string; debut: string; fin: string; ordre: number; statut: string }[];
    reassurance: { icone: string; titre: string; texte: string; ordre: number }[];
    slider: { duree: number; transition: number; auto: boolean; pause_survol: boolean };
    animations: Record<string, boolean | string>;
    partenaires: { actif: boolean; titre: string; vitesse: number };
    mises_en_avant: { nouveautes_jours: number; nb_articles: number; best_mode: string };
  };
  pied_de_page: { presentation: string; copyright: string; credit_texte: string; credit_lien: string; credit_onglet: boolean; acces_admin: boolean };
};

const mediaId = (relativePath: string) => `seed-${createHash("sha1").update(`maquette/${relativePath}`).digest("hex").slice(0, 20)}`;
const LOGO_WHITE = `seed-${createHash("sha1").update("graphic_charter/01_Logos/LTDD_logo_blanc.svg").digest("hex").slice(0, 20)}`;

type Entry = { placement: "main" | "footerShop" | "footerHelp" | "footerBrand" | "footerLegal"; label: string; kind: "store" | "series" | "category" | "brand" | "page" | "campaign" | "url"; value?: string; visibility?: "always" | "campaignActive" | "awardsPublished" | "partnersPublished" | "ambassadorsDisplayable" };

const MENU: Entry[] = [
  { placement: "main", label: "Store", kind: "store" },
  { placement: "main", label: "Séries", kind: "series" },
  { placement: "main", label: "Soldes", kind: "campaign", visibility: "campaignActive" },
  { placement: "main", label: "À propos", kind: "page", value: "a-propos" },
  { placement: "main", label: "Brand Ambassadors", kind: "url", value: "/ambassadeurs", visibility: "ambassadorsDisplayable" },
  { placement: "main", label: "Rewards", kind: "url", value: "/rewards", visibility: "awardsPublished" },
  { placement: "main", label: "Contact", kind: "page", value: "contact" },
  { placement: "footerShop", label: "Hommes", kind: "category", value: "public/hommes" },
  { placement: "footerShop", label: "Femmes", kind: "category", value: "public/femmes" },
  { placement: "footerShop", label: "Enfants", kind: "category", value: "public/enfants" },
  { placement: "footerShop", label: "Cross", kind: "category", value: "public/cross" },
  { placement: "footerShop", label: "Nouveautés", kind: "url", value: "/store?selection=nouveautes" },
  { placement: "footerShop", label: "Séries", kind: "series" },
  { placement: "footerShop", label: "Soldes", kind: "campaign", visibility: "campaignActive" },
  { placement: "footerHelp", label: "Comment commander", kind: "page", value: "comment-commander" },
  { placement: "footerHelp", label: "Livraison et retours", kind: "page", value: "livraison-retours" },
  { placement: "footerHelp", label: "Guide des tailles", kind: "page", value: "guide-des-tailles" },
  { placement: "footerHelp", label: "FAQ", kind: "page", value: "faq" },
  { placement: "footerHelp", label: "Contact", kind: "page", value: "contact" },
  { placement: "footerBrand", label: "À propos", kind: "page", value: "a-propos" },
  { placement: "footerBrand", label: "Brand Ambassadors", kind: "url", value: "/ambassadeurs", visibility: "ambassadorsDisplayable" },
  { placement: "footerBrand", label: "Rewards", kind: "url", value: "/rewards", visibility: "awardsPublished" },
  { placement: "footerBrand", label: "Nos partenaires", kind: "url", value: "/partenaires", visibility: "partnersPublished" },
  { placement: "footerBrand", label: "Devenir ambassadeur", kind: "url", value: "/ambassadeurs#devenir", visibility: "ambassadorsDisplayable" },
  { placement: "footerLegal", label: "Mentions légales", kind: "page", value: "mentions-legales" },
  { placement: "footerLegal", label: "CGV", kind: "page", value: "cgv" },
  { placement: "footerLegal", label: "Confidentialité", kind: "page", value: "confidentialite" },
];

const SECTIONS: Record<HomeSectionKey, { title: string; subtitle: string }> = {
  hero: { title: "Le Temps De Dieu n'est pas celui des Hommes.", subtitle: "Nouvelle collection · Décembre 2026" },
  trust: { title: "", subtitle: "Nos engagements" },
  audiences: { title: "Trouvez votre style", subtitle: "Pour qui ?" },
  categories: { title: "Par type d'article", subtitle: "Catégories" },
  selection: { title: "À ne pas manquer", subtitle: "La sélection" },
  sales: { title: "Soldes de fin d'année", subtitle: "Soldes" },
  series: { title: "Choisissez votre série", subtitle: "Séries" },
  brands: { title: "Nos marques", subtitle: "Marques" },
  ambassadors: { title: "Ils portent LTDD", subtitle: "Brand Ambassadors" },
  story: { title: "Une marque née à Yaoundé", subtitle: "Notre histoire" },
  social: { title: "Rejoignez le mouvement", subtitle: "Suivez-nous" },
  partners: { title: "Ils nous font confiance", subtitle: "Nos partenaires" },
};

const TRUST_ICONS: Record<string, string> = { whatsapp: "message-circle", truck: "truck", store: "store", shield: "shield-check" };
const ANNOUNCEMENT_COLORS: Record<string, "standard" | "red" | "yellow" | "green"> = { standard: "standard", rouge: "red", jaune: "yellow", vert: "green" };
const LINKS: Record<string, string> = { "store.html": "/store", "soldes.html": "/soldes", "livraison-retours.html": "/livraison-retours" };

// The mock-up writes dates as days (Africa/Douala, UTC+1).
const day = (value: string, end: boolean) => (value ? new Date(`${value}T${end ? "23:59:59" : "00:00:00"}+01:00`) : null);
const toLink = (link: string) => LINKS[link] ?? link;

async function seedMenus(prisma: PrismaClient): Promise<number> {
  if ((await prisma.menuEntry.count()) > 0) return 0;
  const positions = new Map<string, number>();
  for (const entry of MENU) {
    const position = (positions.get(entry.placement) ?? 0) + 1;
    positions.set(entry.placement, position);
    await prisma.menuEntry.create({
      data: { placement: entry.placement, label: entry.label, targetKind: entry.kind, targetValue: entry.value ?? "", visibility: entry.visibility ?? "always", position },
    });
  }
  return MENU.length;
}

async function seedHome(prisma: PrismaClient, source: Source): Promise<void> {
  if ((await prisma.homeSection.count()) === 0) {
    for (const [index, key] of HOME_SECTION_KEYS.entries()) {
      await prisma.homeSection.create({ data: { key, ...SECTIONS[key], position: index + 1 } });
    }
  }
  const existing = (id: string) => prisma.media.findUnique({ where: { id }, select: { id: true } });

  if ((await prisma.heroSlide.count()) === 0) {
    for (const slide of source.accueil.slides) {
      const imageId = mediaId(slide.image);
      await prisma.heroSlide.create({
        data: { imageId: (await existing(imageId)) ? imageId : null, title: slide.titre, text: slide.texte, buttonLabel: slide.bouton, link: toLink(slide.lien), position: slide.ordre },
      });
    }
  }
  if ((await prisma.announcementMessage.count()) === 0) {
    for (const message of source.accueil.bandeau) {
      await prisma.announcementMessage.create({
        data: {
          text: message.texte,
          link: toLink(message.lien),
          color: ANNOUNCEMENT_COLORS[message.couleur] ?? "standard",
          startsAt: day(message.debut, false),
          endsAt: day(message.fin, true),
          position: message.ordre,
          status: message.statut === "publie" ? "published" : "hidden",
        },
      });
    }
  }
  if ((await prisma.trustItem.count()) === 0) {
    for (const item of source.accueil.reassurance) {
      await prisma.trustItem.create({ data: { icon: TRUST_ICONS[item.icone] ?? "star", title: item.titre, text: item.texte, position: item.ordre } });
    }
  }
  if ((await prisma.banner.count()) === 0) {
    const menuBanners = [
      { name: "Menu · Nouveaux hoodies", title: "Nouveaux hoodies", text: "Les pièces de la saison", buttonLabel: "Découvrir", link: "/store/article/hoodies", image: "assets/images/produits/pull-over1.jpg" },
      { name: "Menu · Série Bandeau", title: "Série Bandeau", text: "Aux couleurs du drapeau", buttonLabel: "Voir la série", link: "/series/bandeau", image: "assets/images/produits/ensemble1.jpg" },
    ];
    for (const [index, banner] of menuBanners.entries()) {
      const imageId = mediaId(banner.image);
      await prisma.banner.create({ data: { placement: "menu", name: banner.name, title: banner.title, text: banner.text, buttonLabel: banner.buttonLabel, link: banner.link, imageId: (await existing(imageId)) ? imageId : null, position: index + 1 } });
    }
    const salesImage = mediaId("assets/images/produits/entete1.jpg");
    await prisma.banner.create({
      data: {
        placement: "sales",
        name: "Soldes de fin d'année",
        title: "Soldes de fin d'année",
        text: "Jusqu'à -30 % jusqu'au 31 décembre",
        buttonLabel: "J'en profite",
        link: "/soldes",
        imageId: (await existing(salesImage)) ? salesImage : null,
        startsAt: day("2026-12-01", false),
        endsAt: day("2026-12-31", true),
        position: 1,
      },
    });
  }

  const { accueil } = source;
  const animations = accueil.animations;
  const settings: Record<string, unknown> = {
    slider: { ...DEFAULT_HOME_SETTINGS.slider, durationSeconds: accueil.slider.duree, transitionSeconds: accueil.slider.transition, autoplay: accueil.slider.auto, pauseOnHover: accueil.slider.pause_survol },
    animations: {
      ...DEFAULT_HOME_SETTINGS.animations,
      introLogo: animations.intro_logo === true,
      wave: animations.vague === true,
      titleZoom: animations.zoom_titres === true,
      photoHover: animations.survol_photos === true,
      coinDrop: animations.piece_commander === true,
      goldPrize: animations.prix_or === true,
      storeArrow: animations.fleche_store === true,
      introLogoMediaId: (await existing(LOGO_WHITE)) ? LOGO_WHITE : null,
    },
    partnersBlock: { ...DEFAULT_HOME_SETTINGS.partnersBlock, enabled: accueil.partenaires.actif, title: accueil.partenaires.titre, speedSeconds: accueil.partenaires.vitesse },
    featured: {
      ...DEFAULT_HOME_SETTINGS.featured,
      newDays: accueil.mises_en_avant.nouveautes_jours,
      itemCount: accueil.mises_en_avant.nb_articles,
      bestSellerMode: accueil.mises_en_avant.best_mode === "automatique" ? "automatic" : "manual",
    },
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.homeSetting.upsert({ where: { key }, create: { key, value: value as Prisma.InputJsonValue }, update: {} });
  }
}

async function seedFooter(prisma: PrismaClient, source: Source): Promise<void> {
  const footer = source.pied_de_page;
  await prisma.footerConfig.upsert({
    where: { id: "footer" },
    create: {
      id: "footer",
      presentation: footer.presentation,
      copyright: footer.copyright,
      showAdminAccess: footer.acces_admin,
      creditText: footer.credit_texte,
      creditUrl: footer.credit_lien,
      creditNewTab: footer.credit_onglet,
    },
    update: {},
  });
}

// maquette/data/contenus.json has no popular searches: these are the search terms of the "Populaires" chips of the mock-up
// (store.html). Left alone once the table has rows.
const POPULAR_SEARCH_TERMS = ["Hoodie", "Bandeau", "Casquette", "Sacoche"];

async function seedPopularSearches(prisma: PrismaClient): Promise<void> {
  if ((await prisma.popularSearch.count()) > 0) return;
  for (const [index, term] of POPULAR_SEARCH_TERMS.entries()) {
    await prisma.popularSearch.create({ data: { term, termKey: searchTermKey(term), position: index + 1 } });
  }
}

// Tiles of the home page and the size guide of the modal need data the catalog seed does not give:
// categories shown on the home page (when none is) and the measurements table of each size grid.
async function seedCatalogDisplay(prisma: PrismaClient): Promise<void> {
  const flagged = await prisma.category.count({ where: { showOnHome: true } });
  if (flagged === 0) await prisma.category.updateMany({ where: { parentId: null, type: { showOnHome: true } }, data: { showOnHome: true } });

  const guides: Record<string, { columns: string[]; rows: { label: string; values: string[] }[] }> = {
    adult: {
      columns: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
      rows: [
        { label: "Tour de poitrine (cm)", values: ["82–87", "88–93", "94–99", "100–106", "107–113", "114–120", "121–128"] },
        { label: "Largeur t-shirt à plat (cm)", values: ["45", "48", "51", "54", "57", "60", "63"] },
        { label: "Longueur t-shirt (cm)", values: ["66", "69", "72", "74", "76", "78", "80"] },
        { label: "Tour de taille jogging (cm)", values: ["66–71", "72–77", "78–83", "84–90", "91–97", "98–104", "105–112"] },
        { label: "Équivalence EU", values: ["34", "36–38", "40", "42–44", "46", "48–50", "52–54"] },
      ],
    },
    child: {
      columns: ["4A", "6A", "8A", "10A", "12A", "14A"],
      rows: [
        { label: "Taille de l'enfant (cm)", values: ["98–104", "110–116", "122–128", "134–140", "146–152", "158–164"] },
        { label: "Largeur t-shirt à plat (cm)", values: ["33", "36", "39", "42", "44", "46"] },
      ],
    },
    shoe: {
      columns: ["38", "39", "40", "41", "42", "43", "44", "45"],
      rows: [{ label: "Longueur du pied (cm)", values: ["24", "24,7", "25,4", "26", "26,7", "27,4", "28", "28,7"] }],
    },
  };
  for (const [slug, guide] of Object.entries(guides)) {
    const chart = await prisma.sizeChart.findUnique({ where: { slug }, select: { id: true, guide: true } });
    if (chart && chart.guide === null) await prisma.sizeChart.update({ where: { id: chart.id }, data: { guide } });
  }
}

export async function seedStorefront(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as Source;
  const menus = await seedMenus(prisma);
  await seedFooter(prisma, source);
  await seedHome(prisma, source);
  await seedPopularSearches(prisma);
  await seedCatalogDisplay(prisma);
  console.log(`storefront: ${menus} menu entries, footer, home sections, slides, announcements, banners and settings seeded.`);
}
