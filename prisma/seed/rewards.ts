import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";
import { seededMediaId } from "./media-ids";

// French keys of maquette/data/contenus.json → `rewards` and `categories_rewards` become English awards (docs/commun/02 §2).
// The mock-up has no organizer, category, trophy photo nor certificate for SGBC Awards 2020, which the team must now give
// (decision of 1 Dec 2026): the award is seeded as a DRAFT showing "N éléments à compléter". Existing records are never overwritten.

type Source = {
  categories_rewards: string[];
  rewards: {
    slug: string;
    nom: string;
    evenement: string;
    organisateur: string;
    date: string;
    lieu: string;
    laureat: string;
    presentation: string;
    photo: string;
    photos_ceremonie: string[];
    produits: string[];
    accueil: boolean;
    ordre: number;
  }[];
};

export async function seedRewards(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as Source;

  for (const [position, name] of source.categories_rewards.entries()) {
    if (!(await prisma.awardCategory.findFirst({ where: { name } }))) await prisma.awardCategory.create({ data: { name, position } });
  }

  let created = 0;
  for (const award of source.rewards) {
    if (await prisma.award.findUnique({ where: { slug: award.slug }, select: { id: true } })) continue;
    const [year, month] = award.date.split("-").map(Number);
    const products = await prisma.product.findMany({ where: { ref: { in: award.produits } }, select: { id: true } });
    await prisma.award.create({
      data: {
        slug: award.slug,
        name: award.nom,
        event: award.evenement,
        organizer: award.organisateur,
        year: year ?? 2020,
        month: month ?? null,
        location: award.lieu,
        laureate: award.laureat.toLowerCase().startsWith("promoteur") ? "founder" : "brand",
        presentation: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: award.presentation }] }] },
        photoId: seededMediaId(award.photo),
        ceremonyPhotoIds: award.photos_ceremonie.map(seededMediaId),
        productIds: products.map((product) => product.id),
        showOnHome: award.accueil,
        status: "draft",
        position: award.ordre,
        createdBy: "seed",
      },
    });
    created += 1;
  }
  console.log(`rewards: ${source.categories_rewards.length} categories, ${created} awards created as drafts (to complete).`);
}
