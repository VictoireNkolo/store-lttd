"use client";

import { useState } from "react";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";
import { saveSeoSettingsAction } from "../in/next/seo-actions";

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

type SeoSettingsFormProps = {
  values: { defaultTitle: string; titleTemplate: string; defaultDescription: string; allowIndexing: boolean };
  image: MediaSummary | null;
  canManage: boolean;
};

// Global SEO defaults (BO-07 §6): length counters and a preview of the search result.
export function SeoSettingsForm({ values, image, canManage }: SeoSettingsFormProps) {
  const text = getMessages().seo.admin;
  const [title, setTitle] = useState(values.defaultTitle);
  const [description, setDescription] = useState(values.defaultDescription);
  const counter = (count: number, max: number) => text.hints.counter.replace("{count}", String(count)).replace("{max}", String(max));

  const fields = (
    <>
      <TextField
        label={text.fields.defaultTitle}
        name="defaultTitle"
        value={title}
        onChange={(event) => setTitle(event.currentTarget.value)}
        required
        className="md:col-span-2"
        hint={counter(title.length, TITLE_LIMIT)}
      />
      <TextField label={text.fields.titleTemplate} name="titleTemplate" defaultValue={values.titleTemplate} required maxLength={80} hint={text.hints.titleTemplate} className="md:col-span-2" />
      <TextAreaField
        label={text.fields.defaultDescription}
        name="defaultDescription"
        value={description}
        onChange={(event) => setDescription(event.currentTarget.value)}
        required
        className="md:col-span-2"
        hint={counter(description.length, DESCRIPTION_LIMIT)}
      />
      <div className="md:col-span-2">
        <MediaPicker name="defaultImageId" label={text.fields.defaultImage} initial={image ? [image] : []} multiple={false} kind="image" readOnly={!canManage} />
      </div>
      <div className="md:col-span-2">
        <CheckboxField name="allowIndexing" defaultChecked={values.allowIndexing} label={text.fields.allowIndexing} />
        <p className="text-small text-muted">{text.hints.allowIndexing}</p>
      </div>
      <div className="rounded-m bg-surface-2 p-3 md:col-span-2" aria-label={text.preview}>
        <p className="text-small text-muted">{text.preview}</p>
        <p className="font-heading font-bold text-primary">{title}</p>
        <p className="text-small">{description}</p>
      </div>
    </>
  );

  if (!canManage) return <fieldset disabled className="grid gap-4 md:grid-cols-2">{fields}</fieldset>;

  return (
    <ActionForm action={saveSeoSettingsAction} submitLabel={text.save} variant="primary">
      {fields}
    </ActionForm>
  );
}
