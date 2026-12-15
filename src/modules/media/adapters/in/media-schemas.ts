import { z } from "zod";
import { MAX_ALT_LENGTH, MEDIA_FOLDERS } from "../../application/media";

export const folderSchema = z.enum(MEDIA_FOLDERS);

export const uploadFieldsSchema = z.object({
  folder: folderSchema.default("other"),
  alt: z.string().trim().max(MAX_ALT_LENGTH).default(""),
});

export const mediaDetailsSchema = z.object({
  id: z.string().min(1).max(64),
  alt: z.string().trim().min(1).max(MAX_ALT_LENGTH),
  folder: folderSchema,
  focalX: z.coerce.number().int().min(0).max(100),
  focalY: z.coerce.number().int().min(0).max(100),
});

export const deleteMediaSchema = z.object({ id: z.string().min(1).max(64) });

export const mediaListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  folder: folderSchema.optional(),
  // "image" or a comma-separated list such as "image,svg".
  kind: z
    .string()
    .transform((value) => value.split(","))
    .pipe(z.array(z.enum(["image", "svg", "pdf"])).min(1).max(3))
    .optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
