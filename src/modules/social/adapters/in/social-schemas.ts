import { z } from "zod";
import { checkbox, optionalId, optionalText, text } from "@/shared/http/form-schemas";
import { SHARE_CHANNELS, SHARE_CONTENT_TYPES, type ShareChannel, type ShareContentType, type ShareSettings } from "../../application/share";
import { SOCIAL_NETWORKS, type PostInput, type SocialNetwork } from "../../application/social";

export const idSchema = z.object({ id: z.string().min(1) });
export const moveSchema = z.object({ id: z.string().min(1), direction: z.enum(["up", "down"]) });

export const accountFormSchema = z.object({ id: z.string().min(1), name: text(80), url: text(500), showOnSite: checkbox });

export const markPublishedSchema = z.object({ id: z.string().min(1), network: z.enum(SOCIAL_NETWORKS), url: optionalText(500) });

const DOUALA_OFFSET = "+01:00";

// `<input type="datetime-local">` value, read in the shop's time zone (Africa/Douala, UTC+1 all year).
const scheduledAt = z
  .string()
  .trim()
  .optional()
  .transform((value, context) => {
    if (!value) return null;
    const date = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? new Date(`${value}:00${DOUALA_OFFSET}`) : null;
    if (!date || Number.isNaN(date.getTime())) {
      context.addIssue({ code: "custom", message: "invalid date" });
      return z.NEVER;
    }
    return date;
  });

const postFormSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1).max(120),
  contentType: optionalText(30),
  contentId: optionalText(64),
  link: optionalText(500),
  sourceMediaId: optionalId,
  scheduledAt,
});

// The checkboxes, the position numbers and the per-network texts are read field by field.
export function readPostForm(formData: FormData): { id: string | null; input: PostInput } {
  const base = postFormSchema.parse(Object.fromEntries(formData));
  const known = new Set<string>(SOCIAL_NETWORKS);
  const networks = formData.getAll("networks").filter((value): value is SocialNetwork => typeof value === "string" && known.has(value));
  const texts: Record<string, string> = { default: String(formData.get("text_default") ?? "") };
  for (const network of SOCIAL_NETWORKS) texts[network] = String(formData.get(`text_${network}`) ?? "");
  const { id, ...rest } = base;
  return { id: id || null, input: { ...rest, networks, texts } };
}

const positionSchema = z.coerce.number().int().min(1).max(99);

export function readShareSettingsForm(formData: FormData): ShareSettings {
  const enabled = SHARE_CHANNELS.flatMap((channel, index) => {
    if (formData.get(`channel_${channel}`) !== "on") return [];
    const position = positionSchema.safeParse(formData.get(`position_${channel}`));
    return [{ channel, position: position.success ? position.data : index + 1 }];
  });
  enabled.sort((a, b) => a.position - b.position);

  const templates = {} as Record<ShareContentType, string>;
  for (const type of SHARE_CONTENT_TYPES) templates[type] = z.string().max(600).parse(formData.get(`template_${type}`) ?? "");
  return {
    channels: enabled.map((entry) => entry.channel as ShareChannel),
    templates,
    hashtags: z.string().max(400).parse(formData.get("hashtags") ?? ""),
    defaultImageId: optionalId.parse(formData.get("defaultImageId") ?? undefined),
    galleryIds: formData.getAll("galleryIds").filter((value): value is string => typeof value === "string" && value !== ""),
  };
}
