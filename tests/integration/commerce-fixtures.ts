import { prisma } from "@/shared/persistence/prisma-client";

// Catalog, campaigns, delivery and orders rows for the integration tests of the commerce adapters.
export async function cleanCommerce(): Promise<void> {
  await prisma.auditLogEntry.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.orderReferenceCounter.deleteMany();
  await prisma.order.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.deliveryZone.deleteMany();
  await prisma.deliveryOptions.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.productColor.deleteMany();
  await prisma.productCategory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.categoryType.deleteMany();
  await prisma.series.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.color.deleteMany();
  await prisma.sizeChart.deleteMany();
}

export async function givenCommerceCatalog() {
  const brand = await prisma.brand.create({ data: { name: "LTDD", slug: "ltdd", isPrimary: true } });
  const bandeau = await prisma.series.create({ data: { name: "Bandeau", slug: "bandeau", brandId: brand.id } });
  const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S", "M", "L"] } });
  const audience = await prisma.categoryType.create({ data: { name: "Public", slug: "public", assignment: "multiple" } });
  const men = await prisma.category.create({ data: { name: "Hommes", slug: "hommes", typeId: audience.id } });
  const boys = await prisma.category.create({ data: { name: "Garçons", slug: "garcons", typeId: audience.id, parentId: men.id } });
  const black = await prisma.color.create({ data: { code: "noir", name: "Noir", hex: "#0B0B0C" } });

  const tshirt = await prisma.product.create({
    data: {
      ref: "LTDD-TS-010",
      slug: "t-shirt-bandeau",
      name: "T-shirt Bandeau",
      brandId: brand.id,
      seriesId: bandeau.id,
      basePrice: 10_000,
      sizeChartId: chart.id,
      status: "published",
      categories: { create: [{ categoryId: boys.id }] },
      colors: { create: [{ colorId: black.id, position: 0, mediaIds: ["media-tshirt"] }] },
    },
  });
  const hoodie = await prisma.product.create({
    data: { ref: "LTDD-HD-001", slug: "hoodie", name: "Hoodie", brandId: brand.id, basePrice: 20_000, sizeChartId: chart.id, status: "published" },
  });
  const draft = await prisma.product.create({
    data: { ref: "LTDD-CA-001", slug: "casquette", name: "Casquette", brandId: brand.id, basePrice: 5_000, sizeChartId: chart.id, status: "draft" },
  });
  const tshirtM = await prisma.variant.create({ data: { productId: tshirt.id, colorId: black.id, size: "M", sku: "LTDD-TS-010-NOIR-M", stock: 3 } });
  const tshirtL = await prisma.variant.create({ data: { productId: tshirt.id, colorId: black.id, size: "L", sku: "LTDD-TS-010-NOIR-L", stock: 1, price: 12_000 } });
  const hoodieM = await prisma.variant.create({ data: { productId: hoodie.id, colorId: black.id, size: "M", sku: "LTDD-HD-001-NOIR-M", stock: 2 } });
  const draftM = await prisma.variant.create({ data: { productId: draft.id, colorId: black.id, size: "M", sku: "LTDD-CA-001-NOIR-M", stock: 9 } });
  return { brand, bandeau, men, boys, tshirt, hoodie, draft, tshirtM, tshirtL, hoodieM, draftM };
}

export async function givenZones() {
  const center = await prisma.deliveryZone.create({ data: { name: "Yaoundé centre", fee: 1_000, leadTime: "24 h", position: 1 } });
  const other = await prisma.deliveryZone.create({ data: { name: "Autre ville", fee: null, leadTime: "À confirmer", position: 2 } });
  return { center, other };
}
