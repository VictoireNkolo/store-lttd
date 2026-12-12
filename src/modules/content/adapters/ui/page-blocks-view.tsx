import { Crown, Flame, Gem, HandHeart, Heart, Leaf, Shirt, ShieldCheck, Sparkles, Star, Sun, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { MediaLightbox } from "@/modules/media/adapters/ui/media-lightbox";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { buttonClasses } from "@/shared/ui/button";
import { RichText } from "@/shared/ui/rich-text";
import { cn } from "@/shared/ui/cn";
import { tableOfContents, type Block, type BlockOf, type VALUE_ICONS } from "../../application/page-blocks";
import { VideoFacade } from "./video-facade";

type Images = Record<string, MediaSummary>;

const ICONS: Record<(typeof VALUE_ICONS)[number], LucideIcon> = {
  gem: Gem,
  "shield-check": ShieldCheck,
  heart: Heart,
  sparkles: Sparkles,
  star: Star,
  shirt: Shirt,
  sun: Sun,
  flame: Flame,
  leaf: Leaf,
  zap: Zap,
  crown: Crown,
  "hand-heart": HandHeart,
};

function SectionView({ block, images, index }: { block: BlockOf<"section">; images: Images; index: number }) {
  const image = block.imageId ? images[block.imageId] : undefined;
  const imageFirst = block.imagePosition === "left" || (block.imagePosition === "auto" && index % 2 === 0);
  return (
    <section className="grid items-center gap-6 py-7 md:grid-cols-2 md:gap-8">
      <div className={cn("flex flex-col gap-3", imageFirst ? "md:order-2" : undefined)}>
        {block.eyebrow ? <p className="font-heading text-caption font-bold uppercase tracking-widest text-primary">{block.eyebrow}</p> : null}
        {block.name ? <p className="font-heading text-small font-bold uppercase tracking-wider text-muted">{block.name}</p> : null}
        {block.title ? <h2 className="font-display text-h2 uppercase leading-tight">{block.title}</h2> : null}
        <RichText doc={block.body} />
      </div>
      {image ? (
        <figure className={cn("flex flex-col gap-2", imageFirst ? "md:order-1" : undefined)}>
          <span className="relative block aspect-square w-full overflow-hidden rounded-m">
            <MediaImage media={image} sizes="(min-width: 768px) 45vw, 100vw" />
          </span>
          {block.caption ? <figcaption className="text-small text-muted">{block.caption}</figcaption> : null}
        </figure>
      ) : null}
    </section>
  );
}

function TimelineView({ block, images }: { block: BlockOf<"timeline">; images: Images }) {
  return (
    <section className="flex flex-col gap-4 py-7">
      {block.title ? <h2 className="font-display text-h2 uppercase leading-tight">{block.title}</h2> : null}
      <ol className="flex flex-col gap-5 border-l-2 border-primary pl-5 md:flex-row md:gap-5 md:overflow-x-auto md:border-l-0 md:border-t-2 md:pb-3 md:pl-0 md:pt-5">
        {block.items.map((item, index) => {
          const image = item.imageId ? images[item.imageId] : undefined;
          return (
            <li key={index} className="flex shrink-0 flex-col gap-2 md:w-64">
              <span className="font-heading text-h3 font-black text-primary">{item.year}</span>
              <span className="font-heading text-body-l font-bold">{item.title}</span>
              {item.text ? <span className="text-small text-muted">{item.text}</span> : null}
              {image ? (
                <span className="relative block aspect-video w-full overflow-hidden rounded-m">
                  <MediaImage media={image} sizes="16rem" />
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ValuesView({ block }: { block: BlockOf<"values"> }) {
  return (
    <section className="flex flex-col gap-4 py-7">
      {block.title ? <h2 className="font-display text-h2 uppercase leading-tight">{block.title}</h2> : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {block.items.map((item, index) => {
          const Icon = ICONS[item.icon];
          return (
            <li key={index} className="flex flex-col gap-2 rounded-m border border-border bg-surface p-5">
              <Icon size={32} strokeWidth={2} aria-hidden="true" className="text-primary" />
              <h3 className="font-heading text-body-l font-bold">{item.title}</h3>
              <p className="text-small text-muted">{item.text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QuoteView({ block }: { block: BlockOf<"quote"> }) {
  return (
    <figure className="flex flex-col items-center gap-3 py-8 text-center">
      <blockquote className="max-w-prose font-display text-h2 uppercase leading-tight">« {block.text} »</blockquote>
      {block.author ? <figcaption className="text-small text-muted">{block.author}</figcaption> : null}
    </figure>
  );
}

function ButtonView({ block }: { block: BlockOf<"button"> }) {
  return (
    <div className="flex flex-wrap justify-center gap-3 py-7">
      {block.buttons.map((button, index) =>
        /^https?:/i.test(button.href) ? (
          <a key={index} href={button.href} target="_blank" rel="noopener noreferrer" className={buttonClasses(button.style === "primary" ? "primary" : "outline")}>
            {button.label}
          </a>
        ) : (
          <Link key={index} href={button.href || "/"} className={buttonClasses(button.style === "primary" ? "primary" : "outline")}>
            {button.label}
          </Link>
        ),
      )}
    </div>
  );
}

function TextView({ block, anchor }: { block: BlockOf<"text">; anchor?: string }) {
  return (
    <section className="flex scroll-mt-8 flex-col gap-3 py-5" id={anchor}>
      {block.title ? <h2 className="font-display text-h3 uppercase leading-tight">{block.title}</h2> : null}
      <RichText doc={block.body} />
    </section>
  );
}

function FaqView({ block }: { block: BlockOf<"faq"> }) {
  return (
    <section className="flex flex-col gap-3 py-5">
      {block.title ? <h2 className="font-display text-h3 uppercase leading-tight">{block.title}</h2> : null}
      <div className="flex flex-col gap-2">
        {block.items.map((item, index) => (
          <details key={index} className="group rounded-m border border-border bg-surface">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 font-heading font-bold">{item.question}</summary>
            <div className="border-t border-border px-4 py-3">
              <RichText doc={item.answer} />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function GalleryView({ block, images }: { block: BlockOf<"gallery">; images: Images }) {
  const shown = block.imageIds.flatMap((id) => (images[id] ? [images[id]] : []));
  if (shown.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 py-5">
      {block.title ? <h2 className="font-display text-h3 uppercase leading-tight">{block.title}</h2> : null}
      <MediaLightbox images={shown} label={block.title || "Galerie"} />
    </section>
  );
}

function VideoView({ block }: { block: BlockOf<"video"> }) {
  if (!block.url) return null;
  return (
    <figure className="flex flex-col gap-2 py-5">
      <VideoFacade url={block.url} caption={block.caption} />
      {block.caption ? <figcaption className="text-small text-muted">{block.caption}</figcaption> : null}
    </figure>
  );
}

// Renders the blocks of a page (docs/front-office/07 §1), with the table of contents when it applies.
export function PageBlocksView({ blocks, images, tocLabel }: { blocks: Block[]; images: Images; tocLabel: string }) {
  const toc = tableOfContents(blocks);
  const anchors = new Map(toc.map((entry) => [entry.blockId, entry.id]));
  let sectionIndex = 0;
  return (
    <div className="flex flex-col">
      {toc.length > 0 ? (
        <nav aria-label={tocLabel} className="rounded-m border border-border bg-surface p-4">
          <p className="mb-2 font-heading text-caption font-bold uppercase tracking-widest text-muted">{tocLabel}</p>
          <ol className="flex flex-col gap-1">
            {toc.map((entry) => (
              <li key={entry.id}>
                <a href={`#${entry.id}`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-2">
                  {entry.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {blocks.map((block) => {
        switch (block.type) {
          case "section":
            return <SectionView key={block.id} block={block} images={images} index={sectionIndex++} />;
          case "timeline":
            return <TimelineView key={block.id} block={block} images={images} />;
          case "values":
            return <ValuesView key={block.id} block={block} />;
          case "quote":
            return <QuoteView key={block.id} block={block} />;
          case "button":
            return <ButtonView key={block.id} block={block} />;
          case "text":
            return <TextView key={block.id} block={block} anchor={anchors.get(block.id)} />;
          case "faq":
            return <FaqView key={block.id} block={block} />;
          case "gallery":
            return <GalleryView key={block.id} block={block} images={images} />;
          case "video":
            return <VideoView key={block.id} block={block} />;
        }
      })}
    </div>
  );
}
