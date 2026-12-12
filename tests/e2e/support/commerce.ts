import { PrismaClient } from "@prisma/client";
import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";

// Preconditions of the commerce specs on the E2E database (never the development one).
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

export type E2eVariant = { variantId: string; productId: string; ref: string; name: string; color: string; size: string; basePrice: number };

// A distinct variant per test and per project, so that parallel specs never share a stock.
// `discounted`: a product of the seeded campaign (-30 %), or a product outside any campaign.
export async function claimVariant(options: { discounted: boolean; slot: number; stock: number }): Promise<E2eVariant> {
  return withDatabase(async (prisma) => {
    const targets = (await prisma.campaignTarget.findMany({ where: { campaign: { slug: "soldes-fin-annee" } }, select: { targetId: true } })).map((target) => target.targetId);
    const variants = await prisma.variant.findMany({
      where: { enabled: true, price: null, product: { status: "published", deletedAt: null, availability: "available", OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }], id: options.discounted ? { in: targets } : { notIn: targets } } },
      orderBy: { sku: "asc" },
      select: { id: true, size: true, color: { select: { name: true } }, product: { select: { id: true, ref: true, name: true, basePrice: true } } },
    });
    const variant = variants[options.slot % variants.length];
    if (!variant) throw new Error("No variant in the E2E catalog.");
    await prisma.variant.update({ where: { id: variant.id }, data: { stock: options.stock } });
    return { variantId: variant.id, productId: variant.product.id, ref: variant.product.ref, name: variant.product.name, color: variant.color.name, size: variant.size, basePrice: variant.product.basePrice };
  });
}

export async function setStock(variantId: string, stock: number): Promise<void> {
  await withDatabase((prisma) => prisma.variant.update({ where: { id: variantId }, data: { stock } }));
}

export async function stockOf(variantId: string): Promise<number> {
  return withDatabase(async (prisma) => (await prisma.variant.findUniqueOrThrow({ where: { id: variantId } })).stock);
}

export async function orderByReference(reference: string) {
  return withDatabase((prisma) => prisma.order.findUnique({ where: { reference }, include: { lines: true, history: { orderBy: { changedAt: "asc" } } } }));
}

export async function firstZone(): Promise<{ id: string; name: string; fee: number | null }> {
  return withDatabase(async (prisma) => prisma.deliveryZone.findFirstOrThrow({ where: { deletedAt: null, status: "published", fee: { not: null } }, orderBy: { position: "asc" } }));
}

export async function setWhatsappNumber(number: string | null): Promise<void> {
  await withDatabase(async (prisma) => {
    if (number === null) await prisma.setting.deleteMany({ where: { key: "whatsapp" } });
    else await prisma.setting.upsert({ where: { key: "whatsapp" }, create: { key: "whatsapp", value: { number } }, update: { value: { number } } });
  });
}

// Every spec gets its own client IP: the per-IP limit of POST /api/orders never mixes two specs.
export function uniqueIp(testInfo: TestInfo): string {
  return `10.${testInfo.workerIndex % 250}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
}

// -30 % rounded to the nearest 100 FCFA (docs/commun/02 §6).
export function discounted(basePrice: number): number {
  return Math.round((basePrice * 70) / 10_000) * 100;
}

export function fcfaText(amount: number): RegExp {
  return new RegExp(`${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, "\\s")}\\sFCFA`);
}

// The cart provider writes its own state once hydrated: wait for it before writing the stored cart.
export async function fillCart(page: Page, lines: { variant: E2eVariant; quantity: number }[]): Promise<void> {
  await page.goto("/panier");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("ltdd-panier"))).not.toBeNull();
  await page.evaluate(
    (stored) => window.localStorage.setItem("ltdd-panier", JSON.stringify(stored)),
    lines.map(({ variant, quantity }) => ({ variantId: variant.variantId, ref: variant.ref, color: variant.color, size: variant.size, quantity })),
  );
  await page.reload();
}

// An order submitted through the public API, as the checkout does it (same origin, form shown long enough).
export async function submitOrderThroughApi(request: APIRequestContext, baseURL: string, input: { variant: E2eVariant; quantity: number; zoneId: string; phone: string; name?: string; ip: string }) {
  const response = await request.post("/api/orders", {
    headers: { origin: baseURL, "x-forwarded-for": input.ip },
    data: {
      lines: [{ variantId: input.variant.variantId, quantity: input.quantity }],
      customer: { name: input.name ?? "Client E2E", phone: input.phone, email: "" },
      fulfillment: { mode: "delivery", zoneId: input.zoneId, address: "Carrefour Tam-tam" },
      customerNote: "",
      idempotencyKey: null,
      utm: null,
      website: "",
      startedAt: Date.now() - 60_000,
    },
  });
  return { status: response.status(), body: (await response.json()) as { reference?: string; whatsAppMessage?: string; whatsAppUrl?: string; error?: string } };
}

export function randomPhone(): string {
  return `6${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`;
}
