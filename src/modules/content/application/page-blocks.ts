import { z } from "zod";
import { safeHref, sanitizeRichDoc } from "@/shared/kernel/rich-text";

// Blocks of a content page (docs/back-office/07 §1, docs/commun/02 "Page et blocs"). Zod is pure TypeScript:
// the schema lives with the rule it expresses and also normalizes (sanitizes the rich text) what the editor sent.

export const BLOCK_TYPES = ["section", "timeline", "values", "quote", "button", "text", "faq", "gallery", "video"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

// Lucide icons offered to the "values" block; the storefront maps each name to its component.
export const VALUE_ICONS = ["gem", "shield-check", "heart", "sparkles", "star", "shirt", "sun", "flame", "leaf", "zap", "crown", "hand-heart"] as const;

const label = (max: number) => z.string().trim().max(max).default("");
const mediaId = z.string().min(1).max(64).nullable().default(null);
const richText = z.unknown().optional().transform((value) => sanitizeRichDoc(value));
const link = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => value === "" || safeHref(value) !== null)
  .default("");

const base = { id: z.string().min(1).max(40) };

const sectionBlock = z.object({
  ...base,
  type: z.literal("section"),
  eyebrow: label(80),
  name: label(80),
  title: label(160),
  body: richText,
  imageId: mediaId,
  caption: label(160),
  imagePosition: z.enum(["auto", "left", "right"]).default("auto"),
});

const timelineBlock = z.object({
  ...base,
  type: z.literal("timeline"),
  title: label(120),
  items: z.array(z.object({ year: label(40), title: label(120), text: label(300), imageId: mediaId })).max(30),
});

const valuesBlock = z.object({
  ...base,
  type: z.literal("values"),
  title: label(120),
  items: z.array(z.object({ icon: z.enum(VALUE_ICONS).default("sparkles"), title: label(80), text: label(300) })).max(12),
});

const quoteBlock = z.object({ ...base, type: z.literal("quote"), text: label(300), author: label(80) });

const buttonBlock = z.object({
  ...base,
  type: z.literal("button"),
  buttons: z.array(z.object({ label: label(60), href: link, style: z.enum(["primary", "secondary"]).default("primary") })).max(2),
});

const textBlock = z.object({ ...base, type: z.literal("text"), title: label(160), body: richText });

const faqBlock = z.object({
  ...base,
  type: z.literal("faq"),
  title: label(120),
  items: z.array(z.object({ question: label(200), answer: richText })).max(40),
});

const galleryBlock = z.object({ ...base, type: z.literal("gallery"), title: label(120), imageIds: z.array(z.string().min(1).max(64)).max(40) });

// docs/front-office/07 §1: a YouTube, TikTok or Facebook link, embedded only on click.
const VIDEO_HOSTS = /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be|tiktok\.com|facebook\.com|fb\.watch)(\/|$)/i;
const videoBlock = z.object({
  ...base,
  type: z.literal("video"),
  url: z.string().trim().max(500).refine((value) => value === "" || VIDEO_HOSTS.test(value)).default(""),
  caption: label(160),
});

export const blockSchema = z.discriminatedUnion("type", [sectionBlock, timelineBlock, valuesBlock, quoteBlock, buttonBlock, textBlock, faqBlock, galleryBlock, videoBlock]);
export const blocksSchema = z.array(blockSchema).max(60);

export type Block = z.output<typeof blockSchema>;
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;

// Every media identifier a block list refers to (existence and alternative text are checked before saving).
export function mediaIdsOfBlocks(blocks: readonly Block[]): string[] {
  const ids = blocks.flatMap((block): (string | null)[] => {
    switch (block.type) {
      case "section":
        return [block.imageId];
      case "timeline":
        return block.items.map((item) => item.imageId);
      case "gallery":
        return block.imageIds;
      default:
        return [];
    }
  });
  return ids.filter((id): id is string => id !== null);
}

// Every media a page content holds: banner, share image and the images of the blocks.
export function mediaIdsOfContent(content: { bannerId: string | null; seoImageId: string | null; blocks: readonly Block[] }): string[] {
  return [...mediaIdsOfBlocks(content.blocks), ...[content.bannerId, content.seoImageId].filter((id): id is string => id !== null)];
}

export type TocEntry = { id: string; title: string; blockId: string };

export function anchorOf(title: string): string {
  return (
    title
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section"
  );
}

// docs/front-office/07 §1: at least three titled text blocks (legal pages) give a clickable table of contents.
export function tableOfContents(blocks: readonly Block[]): TocEntry[] {
  const titled = blocks.filter((block): block is BlockOf<"text"> => block.type === "text" && block.title.trim() !== "");
  if (titled.length < 3) return [];
  const used = new Map<string, number>();
  return titled.map((block) => {
    const anchor = anchorOf(block.title);
    const count = (used.get(anchor) ?? 0) + 1;
    used.set(anchor, count);
    return { id: count === 1 ? anchor : `${anchor}-${count}`, title: block.title, blockId: block.id };
  });
}
