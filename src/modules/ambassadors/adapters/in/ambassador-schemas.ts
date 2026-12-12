import { z } from "zod";
import { checkbox, idList, localDate, optionalId, text } from "@/shared/http/form-schemas";

// Rows of the "videos" and "campaigns" editors travel as JSON fields: the use case validates their content.
const jsonList = <T extends z.ZodType>(row: T) =>
  z
    .string()
    .max(20_000)
    .default("[]")
    .transform((value, context) => {
      try {
        return z.array(row).parse(JSON.parse(value));
      } catch {
        context.addIssue({ code: "custom", message: "invalid list" });
        return z.NEVER;
      }
    });

export const ambassadorFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  nickname: text(80),
  slug: z.string().trim().min(1).max(80),
  profile: text(120),
  portraitId: optionalId,
  bio: text(600),
  instagram: text(200),
  tiktok: text(200),
  otherLinks: z
    .string()
    .default("")
    .transform((value) => value.split("\n").map((line) => line.trim()).filter(Boolean)),
  lookCaption: text(160),
  videos: jsonList(z.object({ url: z.string().trim().max(500), caption: z.string().trim().max(160).default("") })),
  campaigns: jsonList(z.object({ title: z.string().trim().max(160).default(""), text: z.string().trim().max(400).default(""), period: z.string().trim().max(80).default("") })),
  consentDate: localDate("start"),
  consentEndDate: localDate("end"),
  consentDocumentId: optionalId,
  showOnHome: checkbox,
  status: z.enum(["draft", "published", "hidden"]),
  seoTitle: text(120),
  seoDescription: text(300),
  seoImageId: optionalId,
});

// Repeated fields are read from the FormData itself (several values under one name).
export function ambassadorListFields(formData: FormData): { galleryIds: string[]; productIds: string[] } {
  return { galleryIds: idList(formData, "galleryIds"), productIds: idList(formData, "productIds") };
}

export const idSchema = z.object({ id: z.string().min(1) });
export const moveSchema = z.object({ id: z.string().min(1), direction: z.enum(["up", "down"]) });
