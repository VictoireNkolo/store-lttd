import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import type { PrismaClient } from "@prisma/client";
import { LocalDiskStorage } from "../../src/modules/media/adapters/out/local-disk-storage";
import { PrismaMediaRepository } from "../../src/modules/media/adapters/out/prisma-media-repository";
import { SharpImageProcessor } from "../../src/modules/media/adapters/out/sharp-image-processor";
import type { MediaFolder } from "../../src/modules/media/application/media";
import { UploadMedia } from "../../src/modules/media/application/media-admin";
import { originalFileNameOf } from "../../src/modules/media/application/media-files";
import { systemClock } from "../../src/shared/kernel/clock";

// Imports the images of the mock-up and the brand logos into the media library, then links the seeded
// contents to them. Idempotent: a media has a stable identifier derived from its source path, and
// links are only written where nothing is linked yet. Alternative texts are INDICATIVE (to be reviewed).

const MAQUETTE_IMAGES = "maquette/assets/images";
const CHARTER_LOGOS = "graphic_charter/01_Logos";
const SEED_ACTOR = "seed";

const FOLDER_BY_DIRECTORY: Record<string, MediaFolder> = { produits: "products", series: "series", marque: "brand", partenaires: "partners" };
const BRAND_LOGOS = [
  "LTDD_logo_blanc.svg", "LTDD_logo_jaune.svg", "LTDD_logo_noir.svg", "LTDD_logo_blanc.png", "LTDD_logo_jaune.png", "LTDD_logo_noir.png",
  "LTDD_logotype_tricolore.png", "LTDD_monogramme.png", "LTDD_favicon.svg", "LTDD_favicon_horloge.svg",
];
const LOGO_ALT: Record<string, string> = {
  "LTDD_logo_blanc": "Logo Le Temps De Dieu, version blanche",
  "LTDD_logo_jaune": "Logo Le Temps De Dieu, version jaune",
  "LTDD_logo_noir": "Logo Le Temps De Dieu, version noire",
  "LTDD_logotype_tricolore": "Logotype Le Temps De Dieu aux couleurs du drapeau",
  "LTDD_monogramme": "Monogramme Le Temps De Dieu",
  "LTDD_favicon": "Icône Le Temps De Dieu",
  "LTDD_favicon_horloge": "Icône horloge Le Temps De Dieu",
};
const BRAND_ALT: Record<string, string> = {
  affiche: "Affiche de la marque Le Temps De Dieu",
  promoteur: "Le promoteur de la marque Le Temps De Dieu",
  rewards1: "Visuel du programme Rewards",
};

type Source = {
  referentiels: { series: { slug: string; nom: string; visuel?: string }[]; marques: { slug: string; logo?: string }[]; couleurs: { code: string; nom: string }[] };
  produits: { ref: string; nom: string; couleurs: { code: string; images?: string[] }[] }[];
};

type Candidate = { id: string; path: string; folder: MediaFolder; alt: string; fileName: string };

const seedId = (relativePath: string) => `seed-${createHash("sha1").update(relativePath).digest("hex").slice(0, 20)}`;

function filesIn(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

// "tshirt-bleu-2" → "tshirt bleu 2": readable fallback when nothing better is known about an image.
const humanize = (fileName: string) => basename(fileName, extname(fileName)).replace(/[-_]+/g, " ");

function collectCandidates(source: Source): Candidate[] {
  const colorNames = new Map(source.referentiels.couleurs.map((color) => [color.code, color.nom]));
  const altByPath = new Map<string, string>();
  for (const product of source.produits) {
    for (const color of product.couleurs) {
      for (const image of color.images ?? []) if (!altByPath.has(`maquette/${image}`)) altByPath.set(`maquette/${image}`, `${product.nom}, ${colorNames.get(color.code) ?? color.code}`);
    }
  }
  for (const series of source.referentiels.series) if (series.visuel) altByPath.set(`maquette/${series.visuel}`, `Visuel de la série ${series.nom}`);

  const images = filesIn(MAQUETTE_IMAGES)
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => /\.(jpe?g|png|webp|svg)$/i.test(path))
    .map((path): Candidate => {
      const directory = path.slice(MAQUETTE_IMAGES.length + 1).split("/")[0] ?? "";
      const name = basename(path, extname(path));
      const folder = FOLDER_BY_DIRECTORY[directory] ?? "other";
      const known = altByPath.get(path) ?? (folder === "brand" ? BRAND_ALT[name] : undefined);
      const fallback = folder === "partners" ? `Logo du partenaire ${humanize(path)}` : `Photo LTDD ${humanize(path)}`;
      return { id: seedId(path), path, folder, alt: known ?? fallback, fileName: basename(path) };
    });

  const logos = BRAND_LOGOS.map((fileName): Candidate => {
    const path = `${CHARTER_LOGOS}/${fileName}`;
    const alt = `${LOGO_ALT[basename(fileName, extname(fileName))] ?? "Logo Le Temps De Dieu"}`;
    return { id: seedId(path), path, folder: "brand", alt, fileName };
  });
  return [...images, ...logos];
}

export async function seedMedia(prisma: PrismaClient): Promise<void> {
  if (!existsSync(MAQUETTE_IMAGES) || !existsSync(CHARTER_LOGOS)) {
    console.log("media: source images not found, skipped.");
    return;
  }
  const source = JSON.parse(readFileSync("maquette/data/produits.json", "utf8")) as Source;

  const storage = new LocalDiskStorage(process.env.STORAGE_LOCAL_DIR ?? ".data/uploads");
  let nextId = "";
  const upload = new UploadMedia({
    storage,
    images: new SharpImageProcessor(),
    repository: new PrismaMediaRepository(prisma),
    // The seed is not an administrator action: nothing is written to the journal.
    transaction: { run: (work) => prisma.$transaction((client) => work({ media: new PrismaMediaRepository(client), auditLog: { record: async () => undefined, count: async () => 0 } })) },
    clock: systemClock,
    newId: () => nextId,
  });

  const candidates = collectCandidates(source);
  let imported = 0;
  for (const candidate of candidates) {
    const row = await prisma.media.findUnique({ where: { id: candidate.id } });
    if (row) {
      if (await storage.exists(`${row.id}/${row.revision}/${originalFileNameOf(row)}`)) continue;
      // The database knows the media while the storage was emptied (new machine, cleaned directory): import it again.
      await prisma.media.delete({ where: { id: row.id } });
    }
    nextId = candidate.id;
    await upload.execute({ actor: { userId: SEED_ACTOR }, fileName: candidate.fileName, bytes: new Uint8Array(readFileSync(candidate.path)), folder: candidate.folder, alt: candidate.alt });
    imported += 1;
  }

  const known = new Set(candidates.map((candidate) => candidate.id));
  const idOfSource = (path: string) => seedId(`maquette/${path}`);
  const idOfLogo = (path: string) => seedId(`${CHARTER_LOGOS}/${basename(path)}`);
  let linked = 0;

  for (const product of source.produits) {
    const row = await prisma.product.findUnique({ where: { ref: product.ref }, select: { id: true } });
    if (!row) continue;
    for (const color of product.couleurs) {
      const colorRow = await prisma.color.findUnique({ where: { code: color.code }, select: { id: true } });
      const mediaIds = (color.images ?? []).map(idOfSource).filter((id) => known.has(id));
      if (!colorRow || mediaIds.length === 0) continue;
      const link = await prisma.productColor.findUnique({ where: { productId_colorId: { productId: row.id, colorId: colorRow.id } }, select: { mediaIds: true } });
      if (!link || link.mediaIds.length > 0) continue;
      await prisma.productColor.update({ where: { productId_colorId: { productId: row.id, colorId: colorRow.id } }, data: { mediaIds } });
      linked += 1;
    }
  }

  for (const series of source.referentiels.series) {
    if (!series.visuel) continue;
    linked += (await prisma.series.updateMany({ where: { slug: series.slug, visualId: null }, data: { visualId: idOfSource(series.visuel) } })).count;
  }

  // The brand logo of the mock-up is the white one (dark theme); the black one serves the light theme.
  const mainBrand = source.referentiels.marques[0];
  if (mainBrand?.logo) {
    linked += (
      await prisma.brand.updateMany({
        where: { slug: mainBrand.slug, logoDarkId: null },
        data: { logoDarkId: idOfLogo(mainBrand.logo), logoLightId: idOfLogo("LTDD_logo_noir.svg") },
      })
    ).count;
  }

  console.log(`media: ${candidates.length} files known, ${imported} imported, ${linked} links written.`);
}
