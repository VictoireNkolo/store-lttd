import { z } from "zod";
import type { TaxonomyEntity } from "../../application/taxonomy";

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(80);
const name = z.string().trim().min(1).max(120);
const flag = z.preprocess((value) => value === "on" || value === true, z.boolean());
const visibility = z.enum(["published", "hidden"]);
const optionalId = z.preprocess((value) => (value === "" || value === undefined ? null : value), z.string().min(1).nullable());
const description = z.string().trim().max(2000).default("");
// A media picker sends nothing once its image is removed: the field then clears.
const mediaId = z.string().trim().max(64).default("").transform((value) => value || null);

const guideCell = z.string().max(60);
// The measurements table travels as JSON in a hidden field; an absent or empty field means no guide.
const sizeGuide = z.preprocess(
  (value) => {
    if (typeof value !== "string" || value.trim() === "") return null;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  },
  z
    .object({
      columns: z.array(guideCell).min(1).max(30),
      rows: z.array(z.object({ label: guideCell, values: z.array(guideCell).max(30) })).max(30),
    })
    .nullable(),
);

// The rich text travels as a Tiptap JSON document in a hidden field; the service sanitizes it.
const guideText = z
  .string()
  .max(100_000)
  .default("")
  .transform((value, context): unknown => {
    if (value.trim() === "") return null;
    try {
      return JSON.parse(value);
    } catch {
      context.addIssue({ code: "custom", message: "invalid rich text" });
      return z.NEVER;
    }
  });

export const TAXONOMY_SCHEMAS = {
  categoryType: z.object({
    name,
    slug,
    assignment: z.enum(["single", "multiple"]),
    required: flag,
    showInFilters: flag,
    showInMenu: flag,
    showOnHome: flag,
    status: visibility,
  }),
  category: z.object({
    typeId: z.string().min(1),
    parentId: optionalId,
    name,
    slug,
    description,
    sizeChartId: optionalId,
    imageId: mediaId,
    bannerId: mediaId,
    showOnHome: flag,
    showInMenu: flag,
    status: visibility,
    seoTitle: z.string().trim().max(60).default("").transform((value) => value || null),
    seoDescription: z.string().trim().max(160).default("").transform((value) => value || null),
    seoImageId: mediaId,
  }),
  brand: z.object({
    name,
    slug,
    description,
    links: z.preprocess(
      (value) => (typeof value === "string" ? value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : []),
      z.array(z.url().max(500)).max(10),
    ),
    logoLightId: mediaId,
    logoDarkId: mediaId,
    bannerId: mediaId,
    showOnHome: flag,
    status: visibility,
    seoTitle: z.string().trim().max(60).default("").transform((value) => value || null),
    seoDescription: z.string().trim().max(160).default("").transform((value) => value || null),
    seoImageId: mediaId,
  }),
  series: z.object({
    brandId: z.string().min(1),
    name,
    slug,
    description,
    background: z.enum(["light", "dark"]),
    collection: z.preprocess((value) => (value === "" ? null : value), z.string().trim().max(80).nullable()),
    featured: flag,
    visualId: mediaId,
    status: visibility,
    seoTitle: z.string().trim().max(60).default("").transform((value) => value || null),
    seoDescription: z.string().trim().max(160).default("").transform((value) => value || null),
    seoImageId: mediaId,
  }),
  color: z.object({
    code: slug,
    name,
    hex: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .transform((value) => value.toUpperCase()),
  }),
  sizeChart: z.object({
    slug,
    name,
    sizes: z.preprocess(
      (value) => (typeof value === "string" ? value.split(",").map((size) => size.trim()).filter(Boolean) : []),
      z.array(z.string().max(20)).min(1).max(30),
    ),
    guide: sizeGuide,
    guideText: guideText,
  }),
  attribute: z.object({
    key: z
      .string()
      .trim()
      .regex(/^[a-z][a-zA-Z0-9]*$/)
      .max(40),
    label: name,
  }),
} satisfies Record<TaxonomyEntity, z.ZodType>;

export const taxonomyEntitySchema = z.enum(["categoryType", "category", "brand", "series", "color", "sizeChart", "attribute"]);
