import { z } from "zod";
import { CROP_SCALE } from "../../application/crop-area";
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

// Manual crop (decision of 17 Dec 2026): the area in ten-thousandths of the original, or "reset" to cancel it.
const cropValue = z.coerce.number().int().min(0).max(CROP_SCALE);
export const cropMediaSchema = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("apply"), id: z.string().min(1).max(64), revision: z.coerce.number().int().min(1), left: cropValue, top: cropValue, width: cropValue.min(1), height: cropValue.min(1) }),
  z.object({ intent: z.literal("reset"), id: z.string().min(1).max(64), revision: z.coerce.number().int().min(1) }),
]);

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
