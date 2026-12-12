import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";
import { seededMediaId } from "./media-ids";

// French keys of maquette/data/partenaires.json become English partners (docs/commun/02 §2). The links are
// to be entered later by the team. Existing records are never overwritten.

type Source = {
  categories: { slug: string; nom: string }[];
  partenaires: { slug: string; nom: string; categorie: string; role: string; description: string; logo: string | null; sigle: string; lien: string | null; ordre: number; statut: string }[];
};

export async function seedPartners(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/partenaires.json", "utf8")) as Source;

  const categoryIds = new Map<string, string>();
  for (const [position, category] of source.categories.entries()) {
    const row = await prisma.partnerCategory.upsert({ where: { slug: category.slug }, update: {}, create: { slug: category.slug, name: category.nom, position } });
    categoryIds.set(category.slug, row.id);
  }

  let created = 0;
  for (const partner of source.partenaires) {
    if (await prisma.partner.findUnique({ where: { slug: partner.slug }, select: { id: true } })) continue;
    const categoryId = categoryIds.get(partner.categorie);
    if (!categoryId) continue;
    await prisma.partner.create({
      data: {
        slug: partner.slug,
        name: partner.nom,
        acronym: partner.sigle,
        categoryId,
        role: partner.role,
        description: partner.description,
        logoDarkId: partner.logo ? seededMediaId(partner.logo) : null,
        link: partner.lien,
        showOnHome: true,
        showOnPage: true,
        status: partner.statut === "publie" ? "published" : "draft",
        position: partner.ordre,
        createdBy: "seed",
      },
    });
    created += 1;
  }
  console.log(`partners: ${source.categories.length} types, ${created} partners created.`);
}
