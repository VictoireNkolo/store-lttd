import { richDocToText } from "@/shared/kernel/rich-text";
import type { Block } from "./page-blocks";

export type HomeStoryExtract = { imageId: string | null; caption: string; excerpt: string };

function cutAtWord(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : maxLength).trimEnd()}…`;
}

// "Notre histoire" of the home page (FO-02 §VIII) comes from the first section of the About page: its photo,
// its caption and the beginning of its text. Nothing to show when that section has neither photo nor text.
export function storyFromPage(blocks: readonly Block[], maxLength: number): HomeStoryExtract | null {
  const first = blocks.find((block) => block.type === "section");
  if (!first || first.type !== "section") return null;
  const excerpt = cutAtWord(richDocToText(first.body).replace(/\s+/g, " ").trim(), maxLength);
  if (!excerpt && !first.imageId) return null;
  return { imageId: first.imageId, caption: first.caption, excerpt };
}
