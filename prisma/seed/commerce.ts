import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";

// Campaigns and delivery of maquette/data/produits.json (docs/commun/02 §7). Zones and fees are the
// development defaults of decision D5; the campaign is FICTIVE (commun/07 §3). Existing rows are never overwritten.

type Source = {
  referentiels: {
    campagnes: { slug: string; nom: string; type: "pourcentage" | "montant"; remise: number; badge: string; debut: string; fin: string }[];
    livraison: { modes: string[]; retrait: string; zones: { nom: string; tarif: number | null; delai: string }[] };
  };
  produits: { ref: string; campagne: string | null }[];
};

const DISCOUNT_TYPES = { pourcentage: "percentage", montant: "amount" } as const;
const DELIVERY_PAGE_SLUG = "livraison-retours";

// The delivery reminder of the cart starts with the introduction of the "Livraison et retours" page (decision of 17 Dec 2026).
function deliveryPageLead(): string {
  const contents = JSON.parse(readFileSync("maquette/data/contenus.json", "utf8")) as { pages: { slug: string; chapeau?: string }[] };
  return contents.pages.find((page) => page.slug === DELIVERY_PAGE_SLUG)?.chapeau ?? "";
}

export async function seedCommerce(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/produits.json", "utf8")) as Source;

  for (const campaign of source.referentiels.campagnes) {
    if (await prisma.campaign.findUnique({ where: { slug: campaign.slug } })) continue;
    const refs = source.produits.filter((product) => product.campagne === campaign.slug).map((product) => product.ref);
    const products = await prisma.product.findMany({ where: { ref: { in: refs } }, select: { id: true } });
    await prisma.campaign.create({
      data: {
        name: campaign.nom,
        slug: campaign.slug,
        kind: "sale",
        discountType: DISCOUNT_TYPES[campaign.type],
        value: campaign.remise,
        scope: products.length > 0 ? "products" : "all",
        startsAt: new Date(campaign.debut),
        endsAt: new Date(campaign.fin),
        badgeLabel: campaign.badge,
        showInMenu: true,
        showCountdown: true,
        targets: { create: products.map((product) => ({ targetId: product.id })) },
      },
    });
  }

  if ((await prisma.deliveryZone.count()) === 0) {
    await prisma.deliveryZone.createMany({
      data: source.referentiels.livraison.zones.map((zone, index) => ({ name: zone.nom, fee: zone.tarif, leadTime: zone.delai, position: index + 1 })),
    });
  }

  const modes = source.referentiels.livraison.modes;
  await prisma.deliveryOptions.upsert({
    where: { id: "default" },
    create: { id: "default", deliveryEnabled: modes.includes("livraison"), pickupEnabled: modes.includes("retrait"), pickupAddress: source.referentiels.livraison.retrait, cartReassurance: deliveryPageLead() },
    update: {},
  });
}
