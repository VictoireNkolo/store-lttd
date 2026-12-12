import { z } from "zod";
import { checkbox, localDate, optionalId, optionalText, text } from "@/shared/http/form-schemas";

export const partnerFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().min(1).max(80),
  acronym: text(12),
  categoryId: z.string().min(1),
  role: text(120),
  description: text(400),
  logoDarkId: optionalId,
  logoLightId: optionalId,
  link: optionalText(500),
  openInNewTab: checkbox,
  showOnHome: checkbox,
  showOnPage: checkbox,
  startsAt: localDate("start"),
  endsAt: localDate("end"),
  status: z.enum(["draft", "published", "hidden"]),
});

export const categoryFormSchema = z.object({ id: z.string().optional(), name: z.string().trim().min(1).max(80), slug: z.string().trim().min(1).max(60) });
export const idSchema = z.object({ id: z.string().min(1) });
export const reorderSchema = z.object({ id: z.string().min(1), direction: z.enum(["up", "down"]) });
