import "server-only";
import type { Metadata } from "next";
import { media, pages } from "@/composition-root";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { richDocToText } from "@/shared/kernel/rich-text";
import type { Block } from "../../../application/page-blocks";
import { mediaIdsOfBlocks } from "../../../application/page-blocks";
import type { PublishedPage } from "../../../ports/published-pages";

// Slugs served by dedicated routes: `/[slug]` never renders them.
export const DEDICATED_SLUGS = ["accueil", "store", "contact", "partenaires", "ambassadeurs", "rewards", "guide-des-tailles"];

// The page that tells about delivery, pickup and returns: its zones and fees come from the delivery module, and its
// introduction is the reassurance shown under the cart total (docs/front-office/06 §2).
export const DELIVERY_PAGE_SLUG = "livraison-retours";

export async function cartReassurance(): Promise<{ text: string; href: string } | null> {
  const page = await pages.published.bySlug(DELIVERY_PAGE_SLUG);
  return page && page.lead.trim() !== "" ? { text: page.lead, href: `/${DELIVERY_PAGE_SLUG}` } : null;
}

export async function loadImages(ids: (string | null | undefined)[]): Promise<Record<string, MediaSummary>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const summaries = await media.library.summaries(wanted);
  return Object.fromEntries(summaries.map((summary) => [summary.id, summary]));
}

export async function pageImages(page: PublishedPage): Promise<Record<string, MediaSummary>> {
  return loadImages([...mediaIdsOfBlocks(page.blocks), page.bannerId, page.seoImageId]);
}

// SEO and Open Graph, rendered by the server (CLAUDE.md §4.11) by the seo module: the page's own SEO first, then the
// title template, the lead and the banner.
export async function pageMetadata(page: Pick<PublishedPage, "title" | "lead" | "seoTitle" | "seoDescription" | "seoImageId" | "bannerId">, path: string): Promise<Metadata> {
  return seoMetadata({
    path,
    name: page.title,
    seoTitle: page.seoTitle,
    seoDescription: page.seoDescription,
    fallbackDescription: page.lead,
    imageId: page.seoImageId,
    fallbackImageId: page.bannerId,
  });
}

// JSON-LD `FAQPage` of a page that holds question blocks (docs/front-office/07 §7).
export function faqJsonLd(blocks: Block[]): string | null {
  const questions = blocks.flatMap((block) => (block.type === "faq" ? block.items.filter((item) => item.question) : []));
  if (questions.length === 0) return null;
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: richDocToText(item.answer) } })),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
