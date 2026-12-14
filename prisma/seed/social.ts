import { readFileSync } from "node:fs";
import type { PrismaClient, SocialNetwork } from "@prisma/client";

// Accounts of maquette/data/contenus.json (reseaux.comptes) become one row per network (docs/commun/02 §3).
// Only the Facebook address is real; an empty address keeps the account hidden on the storefront.
// Existing rows are never overwritten.

type Source = { reseaux: { comptes: { slug: string; nom: string; url: string; vitrine: boolean }[] } };

const NETWORK_BY_SLUG: Record<string, SocialNetwork> = {
  facebook: "facebook",
  instagram: "instagram",
  tiktok: "tiktok",
  youtube: "youtube",
  whatsapp: "whatsappChannel",
};

const PLACEHOLDER_NAME = "À renseigner";

const DEFAULT_TEMPLATES = {
  product: "{nom} – {prix_promo} {lien}",
  category: "{nom} chez LTDD {lien}",
  brand: "{nom}, une marque à découvrir chez LTDD {lien}",
  series: "La série {nom} {lien}",
  campaign: "{nom} chez LTDD {lien}",
  page: "{nom} {lien}",
  ambassador: "{nom} porte LTDD {lien}",
  reward: "{nom} {lien}",
};

export async function seedSocial(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as Source;
  const entries = source.reseaux.comptes.flatMap((account) => {
    const network = NETWORK_BY_SLUG[account.slug];
    return network ? [{ network, name: account.nom === PLACEHOLDER_NAME ? "" : account.nom, url: account.url, showOnSite: account.vitrine }] : [];
  });
  // X has no account in the mockup: a placeholder for the manual mode.
  entries.push({ network: "x", name: "", url: "", showOnSite: true });

  for (const [position, entry] of entries.entries()) {
    await prisma.socialAccount.upsert({ where: { network: entry.network }, update: {}, create: { ...entry, position } });
  }
  await prisma.shareSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", channels: ["native", "whatsapp", "facebook", "copy"], templates: DEFAULT_TEMPLATES, hashtags: "#LTDD #LeTempsDeDieu", galleryIds: [] },
  });
  console.log(`social: ${entries.length} accounts and the share settings seeded.`);
}
