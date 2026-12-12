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
};

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 155;

// SEO block of every content (BO-07 §6): length counters, a search-result preview, the share image.
export function SeoFields({ title, description, image, defaultTitle, defaultDescription, readOnly = false }: SeoFieldsProps) {
  const text = getMessages().contentPages.admin.seo;
  const [seoTitle, setSeoTitle] = useState(title);
  const [seoDescription, setSeoDescription] = useState(description);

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
      <MediaPicker name="seoImageId" label={text.image} initial={image ? [image] : []} multiple={false} kind="image" readOnly={readOnly} />
      <div className="rounded-m bg-surface-2 p-3" aria-label={text.preview}>
        <p className="text-small text-muted">{text.preview}</p>
        <p className="font-heading font-bold text-primary">{seoTitle || defaultTitle}</p>
        <p className="text-small">{seoDescription || defaultDescription}</p>
      </div>
    </fieldset>
  );
}
