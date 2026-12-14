import { z } from "zod";

// The forms only coerce the raw input; the business rules (lengths, template mark, public paths) live in the application layer.
const text = z.string().trim();
const flag = z.preprocess((value) => value === "on" || value === true, z.boolean());
const optionalId = z.preprocess((value) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null), z.string().nullable());

export const seoSettingsSchema = z.object({
  defaultTitle: text,
  titleTemplate: text,
  defaultDescription: text,
  defaultImageId: optionalId,
  allowIndexing: flag,
});

export const addRedirectSchema = z.object({ fromPath: text.max(300), toPath: text.max(300) });

export const deleteRedirectSchema = z.object({ id: z.string().min(1).max(100) });
