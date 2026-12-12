import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";
import { seededMediaId } from "./media-ids";

// French keys of maquette/data/contenus.json → `ambassadeurs` become English ambassadors (docs/commun/02 §2).
// The mock-up marks them "publie" but none has a signed image-rights agreement: they are seeded as DRAFTS, because a
// profile cannot be published (nor shown) without the agreement date and document. Existing records are never overwritten.

type Source = {
  ambassadeurs: {
    slug: string;
    nom: string;
    pseudo: string;
    role: string;
    portrait: string;
    bio: string;
    instagram: string;
    tiktok: string;
    look: string;
    produits: string[];
    galerie: string[];
    campagnes: string[];
    accueil: boolean;
    ordre: number;
  }[];
};

export async function seedAmbassadors(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as Source;
  let created = 0;

  for (const ambassador of source.ambassadeurs) {
    if (await prisma.ambassador.findUnique({ where: { slug: ambassador.slug }, select: { id: true } })) continue;
    const products = await prisma.product.findMany({ where: { ref: { in: ambassador.produits } }, select: { id: true } });
    await prisma.ambassador.create({
      data: {
        slug: ambassador.slug,
        name: ambassador.nom,
        nickname: ambassador.pseudo,
        profile: ambassador.role,
        portraitId: seededMediaId(ambassador.portrait),
        bio: ambassador.bio.slice(0, 280),
        instagram: ambassador.instagram,
        tiktok: ambassador.tiktok,
        lookCaption: ambassador.look,
        galleryIds: ambassador.galerie.map(seededMediaId),
        productIds: products.map((product) => product.id),
        campaigns: ambassador.campagnes.map((title) => ({ title, text: "", period: "" })),
        showOnHome: ambassador.accueil,
        status: "draft",
        position: ambassador.ordre,
        createdBy: "seed",
      },
    });
    created += 1;
  }
  console.log(`ambassadors: ${created} created as drafts (no image-rights agreement yet).`);
}
