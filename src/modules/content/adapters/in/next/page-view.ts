import "server-only";
import type { Metadata } from "next";
import { media } from "@/composition-root";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { richDocToText } from "@/shared/kernel/rich-text";
import type { Block } from "../../../application/page-blocks";
import { mediaIdsOfBlocks } from "../../../application/page-blocks";
import type { PublishedPage } from "../../../ports/published-pages";

// Slugs served by dedicated routes: `/[slug]` never renders them.
export const DEDICATED_SLUGS = ["accueil", "store", "contact", "partenaires", "ambassadeurs", "rewards"];

export async function loadImages(ids: (string | null | undefined)[]): Promise<Record<string, MediaSummary>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const summaries = await media.library.summaries(wanted);
  return Object.fromEntries(summaries.map((summary) => [summary.id, summary]));
}

export async function pageImages(page: PublishedPage): Promise<Record<string, MediaSummary>> {
  return loadImages([...mediaIdsOfBlocks(page.blocks), page.bannerId, page.seoImageId]);
}

// SEO and Open Graph, rendered by the server (CLAUDE.md §4.11). Defaults are generated: "title | LTDD", the lead, the banner.
export async function pageMetadata(page: Pick<PublishedPage, "title" | "lead" | "seoTitle" | "seoDescription" | "seoImageId" | "bannerId">, path: string): Promise<Metadata> {
  const images = await loadImages([page.seoImageId ?? page.bannerId]);
  const image = images[page.seoImageId ?? page.bannerId ?? ""];
  const title = page.seoTitle || `${page.title} | LTDD`;
  const description = page.seoDescription || page.lead || getMessages().metadata.defaultDescription;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website", images: image?.openGraphUrl ? [{ url: image.openGraphUrl, width: 1200, height: 630, alt: image.alt }] : undefined },
  };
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
