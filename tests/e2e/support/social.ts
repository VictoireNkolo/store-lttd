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
      data: { channels: ["native", "whatsapp", "facebook", "copy"], hashtags: "#LTDD #LeTempsDeDieu", galleryIds: [], defaultImageId: null },
    }),
  );
}
