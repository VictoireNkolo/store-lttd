import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).default("");
const optionalId = z
  .string()
  .trim()
  .max(64)
  .optional()
  .transform((value) => (value ? value : null));

// Blocks travel as one JSON field (the block editor owns its state): the use case validates their content.
const blocksField = z
  .string()
  .max(500_000)
  .default("[]")
  .transform((value, context) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      context.addIssue({ code: "custom", message: "invalid blocks" });
      return z.NEVER;
    }
  });

export const savePageSchema = z.object({
  id: z.string().min(1),
  title: text(160),
  slug: z.string().trim().max(80).optional(),
  lead: text(600),
  blocks: blocksField,
  bannerId: optionalId,
  seoTitle: text(120),
  seoDescription: text(300),
  seoImageId: optionalId,
});

export const createPageSchema = z.object({ title: z.string().trim().min(1).max(160), slug: z.string().trim().min(1).max(80) });

export const pageIdSchema = z.object({ id: z.string().min(1) });
export const restoreVersionSchema = z.object({ id: z.string().min(1), versionId: z.string().min(1) });

// One subject per line in the form; the use case checks the ones the site buttons need.
export const contactSettingsFormSchema = z.object({
  boxTitle: text(120),
  boxText: text(400),
  subjects: z
    .string()
    .default("")
    .transform((value) => value.split("\n").map((line) => line.trim()).filter(Boolean)),
  buttonLabel: z.string().trim().min(1).max(60),
  redirectDelaySeconds: z.coerce.number().int().min(0).max(10),
  notice: text(300),
  showMap: z.string().optional().transform((value) => value === "on"),
});

export const moduleOptionsFormSchema = z.object({
  slug: z.enum(["partenaires", "rewards", "ambassadeurs"]),
  groupByType: z.string().optional().transform((value) => value === "on"),
  order: z.enum(["chronological", "manual"]).default("chronological"),
  grouping: z.enum(["none", "year", "category"]).default("none"),
  keyFigures: z.string().optional().transform((value) => value === "on"),
});
