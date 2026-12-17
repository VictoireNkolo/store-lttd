"use client";

import { useState } from "react";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { TextAreaField } from "./text-area-field";
import { TextField } from "./text-field";

type SeoFieldsProps = {
  title: string;
  description: string;
  image: MediaSummary | null;
  // Generated defaults (name + "| LTDD", short description): shown as hints when nothing is typed (BO-07 §6).
  defaultTitle: string;
  defaultDescription: string;
  readOnly?: boolean;
  // Address of the card generated for this content when it has no share image of its own (docs/front-office/08 §4); only
  // known for a content that already exists. Without it, the preview says that the default image of the site is used.
  generatedCardUrl?: string | null;
  // What the generated card is made of: a product (photo, name, displayed price) or another content (name, visual).
  generatedFrom?: "product" | "content";
};

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 155;

// SEO block of every content (BO-07 §6): length counters, a search-result preview, the share image.
export function SeoFields({ title, description, image, defaultTitle, defaultDescription, readOnly = false, generatedCardUrl = null, generatedFrom = "product" }: SeoFieldsProps) {
  const text = getMessages().contentPages.admin.seo;
  const [seoTitle, setSeoTitle] = useState(title);
  const [seoDescription, setSeoDescription] = useState(description);
  const [shareImage, setShareImage] = useState<MediaSummary | null>(image);
  const preview = getMessages().sharePreview;
  const cardUrl = shareImage?.openGraphUrl ?? generatedCardUrl;

  return (
    <fieldset disabled={readOnly} className="flex flex-col gap-4 rounded-m border border-border p-4">
      <legend className="px-2 font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.legend}</legend>
      <TextField
        label={text.title}
        name="seoTitle"
        value={seoTitle}
        onChange={(event) => setSeoTitle(event.currentTarget.value)}
        placeholder={defaultTitle}
        hint={text.counter.replace("{count}", String(seoTitle.length)).replace("{max}", String(TITLE_LIMIT))}
      />
      <TextAreaField
        label={text.description}
        name="seoDescription"
        value={seoDescription}
        onChange={(event) => setSeoDescription(event.currentTarget.value)}
        placeholder={defaultDescription}
        hint={text.counter.replace("{count}", String(seoDescription.length)).replace("{max}", String(DESCRIPTION_LIMIT))}
      />
      <MediaPicker name="seoImageId" label={text.image} initial={image ? [image] : []} multiple={false} kind="image" readOnly={readOnly} onChange={(selected) => setShareImage(selected[0] ?? null)} />
      <div className="rounded-m bg-surface-2 p-3" aria-label={text.preview}>
        <p className="text-small text-muted">{text.preview}</p>
        <p className="font-heading font-bold text-primary">{seoTitle || defaultTitle}</p>
        <p className="text-small">{seoDescription || defaultDescription}</p>
      </div>
      <figure className="flex max-w-md flex-col overflow-hidden rounded-m border border-border bg-surface-2" data-testid="share-card-preview">
        <figcaption className="px-3 pt-3 font-heading text-caption font-bold uppercase tracking-widest text-muted">{preview.title}</figcaption>
        {cardUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- 1200 × 630 card, the same file that the networks fetch
          <img src={cardUrl} alt={preview.alt} width={1200} height={630} className="mt-2 h-auto w-full" />
        ) : (
          <p className="m-3 text-small text-muted">{preview.defaultImage}</p>
        )}
        <div className="flex flex-col gap-1 p-3">
          <p className="font-heading font-bold">{seoTitle || defaultTitle}</p>
          <p className="text-small text-muted">{seoDescription || defaultDescription}</p>
          {!shareImage && generatedCardUrl ? <p className="text-caption text-muted">{generatedFrom === "product" ? preview.generatedNote : preview.generatedContentNote}</p> : null}
        </div>
      </figure>
    </fieldset>
  );
}
