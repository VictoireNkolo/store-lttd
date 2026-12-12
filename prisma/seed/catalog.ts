import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";
import { buildSku } from "../../src/modules/catalog/application/variants";

// French keys of maquette/data/produits.json → English identifiers (docs/commun/02 §7).
// Prices, stock and texts are INDICATIVE. Existing rows are never overwritten.

type Source = {
  referentiels: {
    marques: { slug: string; nom: string }[];
    types_categories: { slug: string; nom: string; affectation: "unique" | "multiple"; obligatoire: boolean; filtre: boolean; menu: boolean; accueil: boolean; ordre: number }[];
    categories: { slug: string; type: string; nom: string; ordre: number; grille_tailles?: string }[];
    series: { slug: string; nom: string; marque: string; fond: "clair" | "sombre"; description: string }[];
    couleurs: { code: string; nom: string; hex: string }[];
    grilles_tailles: Record<string, { nom: string; tailles: string[] }>;
  };
  produits: {
    ref: string;
    slug: string;
    nom: string;
    marque: string;
    serie: string | null;
    categories: Record<string, string | string[]>;
    prix: number;
    mises_en_avant: { nouveaute: boolean; best_seller: boolean; coup_de_coeur: boolean };
    disponibilite: "disponible" | "bientot" | "indisponible";
    description: string;
    caracteristiques: Record<string, string>;
    grille_tailles: string;
    couleurs: { code: string }[];
    stock: Record<string, Record<string, number>>;
    date_ajout: string;
    statut: string;
    seo?: { titre?: string; description?: string };
  }[];
};

const SIZE_CHART_SLUGS: Record<string, string> = { adulte: "adult", enfant: "child", pointures: "shoe", unique: "one-size" };

const ATTRIBUTES: { key: string; source: string; label: string }[] = [
  { key: "material", source: "matiere", label: "Matière" },
  { key: "fit", source: "coupe", label: "Coupe" },
  { key: "print", source: "impression", label: "Impression ou broderie" },
  { key: "composition", source: "composition", label: "Composition" },
  { key: "care", source: "entretien", label: "Entretien" },
  { key: "dimensions", source: "dimensions", label: "Dimensions" },
  { key: "origin", source: "origine", label: "Origine" },
];

const AVAILABILITY = { disponible: "available", bientot: "comingSoon", indisponible: "unavailable" } as const;

function richText(text: string) {
  return { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] };
}

function firstSentence(text: string): string {
  const end = text.search(/[.!?](\s|$)/);
  return (end === -1 ? text : text.slice(0, end + 1)).slice(0, 240);
}

export async function seedCatalog(prisma: PrismaClient): Promise<void> {
  const source = JSON.parse(readFileSync("maquette/data/produits.json", "utf8")) as Source;
  const ref = source.referentiels;

  for (const [index, [code, chart]] of Object.entries(ref.grilles_tailles).entries()) {
    const slug = SIZE_CHART_SLUGS[code] ?? code;
    await prisma.sizeChart.upsert({ where: { slug }, create: { slug, name: chart.nom, sizes: chart.tailles, position: index + 1 }, update: {} });
  }

  for (const [index, color] of ref.couleurs.entries()) {
    await prisma.color.upsert({ where: { code: color.code }, create: { code: color.code, name: color.nom, hex: color.hex, position: index + 1 }, update: {} });
  }

  for (const [index, attribute] of ATTRIBUTES.entries()) {
    await prisma.attribute.upsert({ where: { key: attribute.key }, create: { key: attribute.key, label: attribute.label, position: index + 1 }, update: {} });
  }

  for (const [index, brand] of ref.marques.entries()) {
    await prisma.brand.upsert({
      where: { slug: brand.slug },
      create: { slug: brand.slug, name: brand.nom, isPrimary: brand.slug === "ltdd", position: index + 1 },
      update: {},
    });
  }

  for (const type of ref.types_categories) {
    await prisma.categoryType.upsert({
      where: { slug: type.slug },
      create: {
        slug: type.slug,
        name: type.nom,
        assignment: type.affectation === "unique" ? "single" : "multiple",
        required: type.obligatoire,
        showInFilters: type.filtre,
        showInMenu: type.menu,
        showOnHome: type.accueil,
        position: type.ordre,
      },
      update: {},
    });
  }

  const types = new Map((await prisma.categoryType.findMany()).map((type) => [type.slug, type.id]));
  const sizeCharts = new Map((await prisma.sizeChart.findMany()).map((chart) => [chart.slug, chart.id]));

  for (const category of ref.categories) {
    const typeId = types.get(category.type);
    if (!typeId) throw new Error(`Unknown category type ${category.type}`);
    const sizeChartId = category.grille_tailles ? sizeCharts.get(SIZE_CHART_SLUGS[category.grille_tailles] ?? "") : undefined;
    await prisma.category.upsert({
      where: { typeId_slug: { typeId, slug: category.slug } },
      create: { typeId, slug: category.slug, name: category.nom, position: category.ordre, sizeChartId },
      update: {},
    });
  }

  const brands = new Map((await prisma.brand.findMany()).map((brand) => [brand.slug, brand.id]));
  for (const [index, series] of ref.series.entries()) {
    const brandId = brands.get(series.marque);
    if (!brandId) throw new Error(`Unknown brand ${series.marque}`);
    await prisma.series.upsert({
      where: { slug: series.slug },
      create: { slug: series.slug, name: series.nom, brandId, description: series.description, background: series.fond === "clair" ? "light" : "dark", position: index + 1 },
      update: {},
    });
  }

  const seriesIds = new Map((await prisma.series.findMany()).map((series) => [series.slug, series.id]));
  const colors = new Map((await prisma.color.findMany()).map((color) => [color.code, color.id]));
  const categories = await prisma.category.findMany({ include: { type: true } });
  const categoryId = (typeSlug: string, slug: string) => categories.find((category) => category.type.slug === typeSlug && category.slug === slug)?.id;

  let created = 0;
  for (const [index, product] of source.produits.entries()) {
    if (await prisma.product.findUnique({ where: { ref: product.ref } })) continue;

    const chartSlug = SIZE_CHART_SLUGS[product.grille_tailles] ?? product.grille_tailles;
    const sizeChart = await prisma.sizeChart.findUniqueOrThrow({ where: { slug: chartSlug } });
    const categoryIds = Object.entries(product.categories).flatMap(([typeSlug, slugs]) =>
      (Array.isArray(slugs) ? slugs : [slugs]).map((slug) => categoryId(typeSlug, slug)).filter((id): id is string => Boolean(id)),
    );
    const attributes = Object.fromEntries(
      ATTRIBUTES.filter((attribute) => product.caracteristiques[attribute.source]).map((attribute) => [attribute.key, product.caracteristiques[attribute.source]]),
    );

    await prisma.product.create({
      data: {
        ref: product.ref,
        slug: product.slug,
        name: product.nom,
        shortDescription: firstSentence(product.description),
        description: richText(product.description),
        brandId: brands.get(product.marque) ?? "",
        seriesId: product.serie ? seriesIds.get(product.serie) : undefined,
        attributes,
        basePrice: product.prix,
        sizeChartId: sizeChart.id,
        availability: AVAILABILITY[product.disponibilite],
        newOverride: product.mises_en_avant.nouveaute ? "yes" : "no",
        bestSeller: product.mises_en_avant.best_seller,
        staffPick: product.mises_en_avant.coup_de_coeur,
        addedAt: new Date(`${product.date_ajout}T00:00:00+01:00`),
        publishAt: new Date(`${product.date_ajout}T00:00:00+01:00`),
        status: product.statut === "publie" ? "published" : "draft",
        position: index + 1,
        seoTitle: product.seo?.titre,
        seoDescription: product.seo?.description,
        categories: { create: categoryIds.map((id) => ({ categoryId: id })) },
        colors: {
          create: product.couleurs.map((color, position) => ({ colorId: colors.get(color.code) ?? "", position })),
        },
        variants: {
          create: product.couleurs.flatMap((color) =>
            sizeChart.sizes.map((size) => {
              const stock = product.stock[color.code]?.[size];
              return {
                colorId: colors.get(color.code) ?? "",
                size,
                sku: buildSku(product.ref, color.code, size),
                stock: stock ?? 0,
                enabled: stock !== undefined,
              };
            }),
          ),
        },
      },
    });
    created += 1;
  }

  console.log(`catalog: ${ref.couleurs.length} colors, ${ref.categories.length} categories, ${ref.series.length} series, ${created} new products.`);
}
