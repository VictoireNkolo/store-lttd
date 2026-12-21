import { PrismaClient } from "@prisma/client";

// Direct access to the E2E database for the fixtures a screen cannot create quickly (ambassadors with a given
// end of rights, awards, a partner without logo). Never the development database.
export async function withTestDatabase<T>(work: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST is not set (see .env.example).");
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    return await work(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

// Pictures every module accepts: a raster image with its alternative text, outside the private folders. Other tests
// upload media without one, which the publication rules rightly refuse ("média à corriger").
export async function anyMediaIds(count: number): Promise<string[]> {
  return withTestDatabase(async (prisma) =>
    (
      await prisma.media.findMany({
        where: { mime: { in: ["image/jpeg", "image/png", "image/webp"] }, alt: { not: "" }, folder: { not: "consents" } },
        take: count,
        select: { id: true },
        orderBy: { id: "asc" },
      })
    ).map((media) => media.id),
  );
}

export function uniqueSlug(prefix: string, projectName: string): string {
  return `${prefix}-${projectName.replace(/\W/g, "")}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`.toLowerCase();
}

// Origin of the application under test (the Origin header the public endpoint expects).
export function baseOrigin(): string {
  return `http://localhost:${process.env.E2E_PORT ?? 3100}`;
}
