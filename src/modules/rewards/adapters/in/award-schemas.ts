import { z } from "zod";
import { checkbox, idList, optionalId, optionalText, text } from "@/shared/http/form-schemas";

const richDocument = z
  .string()
  .max(200_000)
  .default("")
  .transform((value, context) => {
    if (!value) return { type: "doc", content: [] };
    try {
      return JSON.parse(value) as unknown;
    } catch {
      context.addIssue({ code: "custom", message: "invalid document" });
      return z.NEVER;
    }
  });

// Mandatory fields are checked by the use case (BO-06.7, with the list of what is missing): the schema only types the form.
export const awardFormSchema = z.object({
  id: z.string().optional(),
  name: text(160),
  slug: z.string().trim().min(1).max(80),
  event: text(160),
  organizer: text(160),
  categoryId: optionalId,
  year: z.coerce.number().int().catch(0),
  month: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : null)),
  location: text(120),
  laureate: z.enum(["brand", "founder", "ambassador", "collection"]),
  presentation: richDocument,
  photoId: optionalId,
  trophyPhotoId: optionalId,
  certificateId: optionalId,
  externalLink: optionalText(500),
  showOnHome: checkbox,
  status: z.enum(["draft", "published", "hidden"]),
  seoTitle: text(120),
  seoDescription: text(300),
  seoImageId: optionalId,
});

export function awardListFields(formData: FormData): { ceremonyPhotoIds: string[]; productIds: string[] } {
  return { ceremonyPhotoIds: idList(formData, "ceremonyPhotoIds"), productIds: idList(formData, "productIds") };
}

export const categoryFormSchema = z.object({ id: z.string().optional(), name: z.string().trim().min(1).max(80), status: z.enum(["published", "hidden"]).default("published") });
export const idSchema = z.object({ id: z.string().min(1) });
export const moveSchema = z.object({ id: z.string().min(1), direction: z.enum(["up", "down"]) });
