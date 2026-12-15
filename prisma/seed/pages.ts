import { readFileSync } from "node:fs";
import type { Prisma, PrismaClient } from "@prisma/client";
import { PROTECTED_PAGES, parseContactSettings, type PageContent, type PageKind } from "../../src/modules/content/application/page";
import { blocksSchema, type Block } from "../../src/modules/content/application/page-blocks";
import { PROVISIONAL_TEXT, paragraphs, seededMediaId } from "./media-ids";

// French keys of maquette/data/contenus.json → `pages` become English pages and blocks (docs/commun/02 §2).
// Existing pages are never overwritten: an administrator's changes survive a new seed. The Latin texts are provisional.

type SourceBlock = { type: string; titre?: string; surtitre?: string; accroche?: string; texte?: string; image?: string; legende?: string; items?: string[][] };
type SourcePage = {
  slug: string;
  titre: string;
  type: "systeme" | "institutionnelle" | "module";
  chapeau?: string;
  blocs?: SourceBlock[];
  contact?: { chapeau: string; encadre_titre: string; encadre_texte: string; objets: string[]; bouton: string; delai_redirection: number; mention: string; afficher_carte: boolean };
};

const VALUE_ICONS = ["gem", "shield-check", "heart", "flame"] as const;

function toBlocks(slug: string, source: SourceBlock[]): Block[] {
  let valuesIndex = 0;
  const blocks = source.map((block, index): unknown => {
    const id = `${slug}-${index + 1}`;
    switch (block.type) {
      case "section":
        return { id, type: "section", eyebrow: block.surtitre ?? "", name: block.titre ?? "", title: block.accroche ?? "", body: paragraphs(block.texte ?? PROVISIONAL_TEXT), imageId: block.image ? seededMediaId(block.image) : null, caption: block.legende ?? "" };
      case "frise":
        return { id, type: "timeline", title: block.titre ?? "", items: (block.items ?? []).map(([year, title]) => ({ year: year ?? "", title: title ?? "", text: "", imageId: null })) };
      case "valeurs":
        return { id, type: "values", title: block.titre ?? "", items: (block.items ?? []).map(([title, text]) => ({ icon: VALUE_ICONS[valuesIndex++ % VALUE_ICONS.length], title: title ?? "", text: text ?? "" })) };
      case "citation":
        return { id, type: "quote", text: block.texte ?? "", author: "" };
      case "bouton":
        return {
          id,
          type: "button",
          buttons: [
            { label: block.texte ?? "Découvrir le Store", href: "/store", style: "primary" },
            { label: "Nous contacter", href: "/contact", style: "secondary" },
          ],
        };
      case "faq":
        return { id, type: "faq", title: block.titre ?? "", items: [{ question: "Question à rédiger", answer: paragraphs(PROVISIONAL_TEXT) }] };
      default:
        return { id, type: "text", title: block.titre ?? "", body: paragraphs(block.texte && block.texte !== "…" ? block.texte : PROVISIONAL_TEXT) };
    }
  });
  return blocksSchema.parse(blocks);
}

// Module pages that contenus.json does not list; texts taken from maquette/guide-des-tailles.html.
const EXTRA_PAGES: SourcePage[] = [
  {
    slug: "guide-des-tailles",
    titre: "Guide des tailles",
    type: "module",
    chapeau: "Mesurez un vêtement qui vous va bien, posé à plat, et comparez avec nos tableaux. Entre deux tailles, prenez la plus grande ; pour un effet oversize, prenez une taille au-dessus.",
  },
];

export async function seedPages(prisma: PrismaClient): Promise<void> {
  const loaded = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as { pages: SourcePage[] };
  const source = { pages: [...loaded.pages, ...EXTRA_PAGES.filter((extra) => !loaded.pages.some((page) => page.slug === extra.slug))] };
  const protectedKinds = new Map<string, PageKind>(PROTECTED_PAGES.map((page) => [page.slug, page.kind]));
  let created = 0;

  for (const [position, page] of source.pages.entries()) {
    const slug = page.slug === "accueil" ? "accueil" : page.slug;
    if (await prisma.page.findUnique({ where: { slug }, select: { id: true } })) continue;

    const kind: PageKind = protectedKinds.get(slug) ?? (page.type === "systeme" ? "system" : page.type === "module" ? "module" : "institutional");
    const isContact = slug === "contact";
    const lead = isContact ? (page.contact?.chapeau ?? "") : (page.chapeau ?? "");
    const blocks = kind === "institutional" ? toBlocks(slug, page.blocs ?? []) : [];
    const content: PageContent = { title: page.titre, lead, blocks, bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null };
    const settings = isContact && page.contact
      ? parseContactSettings({
          boxTitle: page.contact.encadre_titre,
          boxText: page.contact.encadre_texte,
          subjects: page.contact.objets,
          buttonLabel: page.contact.bouton,
          redirectDelaySeconds: page.contact.delai_redirection,
          notice: page.contact.mention,
          showMap: page.contact.afficher_carte,
        })
      : {};

    const row = await prisma.page.create({
      data: {
        slug,
        kind,
        status: "published",
        title: content.title,
        lead: content.lead,
        blocks: content.blocks as unknown as Prisma.InputJsonValue,
        published: content as unknown as Prisma.InputJsonValue,
        publishedAt: new Date(),
        settings: settings as Prisma.InputJsonValue,
        position,
        createdBy: "seed",
      },
    });
    await prisma.pageVersion.create({ data: { pageId: row.id, content: content as unknown as Prisma.InputJsonValue, authorId: null } });
    created += 1;
  }
  console.log(`pages: ${source.pages.length} known, ${created} created.`);
}
