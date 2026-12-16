import { PrismaClient } from "@prisma/client";

// Preconditions and checks of the social specs on the E2E database (never the development one).
async function withDatabase<T>(work: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST is not set (see .env.example).");
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    return await work(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

export async function shareCount(channel: string): Promise<number> {
  return withDatabase((prisma) => prisma.share.count({ where: { channel } }));
}

export async function visitCount(source: string): Promise<number> {
  return withDatabase((prisma) => prisma.socialVisit.count({ where: { source } }));
}

export async function setAccount(network: "facebook" | "instagram" | "tiktok" | "youtube" | "x" | "whatsappChannel", data: { url?: string; name?: string; showOnSite?: boolean }): Promise<void> {
  await withDatabase((prisma) => prisma.socialAccount.update({ where: { network }, data }));
}

export async function accountOf(network: "facebook" | "instagram") {
  return withDatabase((prisma) => prisma.socialAccount.findUniqueOrThrow({ where: { network } }));
}

export async function firstPublishedProduct(): Promise<{ id: string; name: string; slug: string }> {
  return withDatabase((prisma) => prisma.product.findFirstOrThrow({ where: { status: "published", deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } }));
}

export async function postByTitle(title: string) {
  return withDatabase((prisma) => prisma.socialPost.findFirst({ where: { title } }));
}

export async function deletePostsByTitle(title: string): Promise<void> {
  await withDatabase((prisma) => prisma.socialPost.deleteMany({ where: { title } }));
}

export async function resetShareSettings(): Promise<void> {
  await withDatabase((prisma) =>
    prisma.shareSettings.update({
      where: { id: "default" },
      data: { channels: ["native", "whatsapp", "facebook", "copy"], hashtags: "#LTDD #LeTempsDeDieu", galleryIds: [] },
    }),
  );
}

// A campaign dated in 2030, so that it changes no price while the specs run; `enabled: false` makes it a disabled one.
export async function createIdleCampaign(name: string, slug: string, enabled = true): Promise<string> {
  return withDatabase(async (prisma) => {
    const campaign = await prisma.campaign.create({
      data: { name, slug, discountType: "percentage", value: 10, enabled, startsAt: new Date("2030-01-01T00:00:00Z"), endsAt: new Date("2030-02-01T00:00:00Z") },
    });
    return campaign.id;
  });
}

export async function deleteCampaign(id: string): Promise<void> {
  await withDatabase((prisma) => prisma.campaign.deleteMany({ where: { id } }));
}

export async function publishedPageOf(slug: string): Promise<{ id: string; title: string }> {
  return withDatabase(async (prisma) => {
    const page = await prisma.page.findFirstOrThrow({ where: { slug, deletedAt: null } });
    return { id: page.id, title: page.title };
  });
}

export async function createDraftPostFor(productId: string, title: string): Promise<void> {
  await withDatabase((prisma) =>
    prisma.socialPost.create({
      data: { title, contentType: "product", contentId: productId, networks: ["facebook"], texts: { default: "Texte {lien}" }, statusByNetwork: { facebook: { status: "draft" } }, authorId: "e2e" },
    }),
  );
}

// Runs `work` with every variant of the product at zero stock, then puts the stock back.
export async function withSoldOutProduct<T>(productId: string, work: () => Promise<T>): Promise<T> {
  const saved = await withDatabase((prisma) => prisma.variant.findMany({ where: { productId }, select: { id: true, stock: true } }));
  await withDatabase((prisma) => prisma.variant.updateMany({ where: { productId }, data: { stock: 0 } }));
  try {
    return await work();
  } finally {
    await withDatabase(async (prisma) => {
      for (const variant of saved) await prisma.variant.update({ where: { id: variant.id }, data: { stock: variant.stock } });
    });
  }
}
