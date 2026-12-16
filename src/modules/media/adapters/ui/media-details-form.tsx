"use client";

import { useActionState, useState, type KeyboardEvent, type MouseEvent } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { MEDIA_FOLDERS, type PublicMediaFolder } from "../../application/media";
import type { MediaSummary } from "../../ports/media-summary";
import { updateMediaDetailsAction, type MediaActionResult } from "../in/next/media-actions";
import { MediaImage } from "./media-image";

type MediaDetailsFormProps = {
  media: MediaSummary;
  focal: { x: number; y: number };
  readOnly: boolean;
};

const CROPS = [
  { key: "product", ratio: "4 / 5" },
  { key: "square", ratio: "1 / 1" },
  { key: "banner", ratio: "16 / 9" },
  { key: "share", ratio: "1200 / 630" },
] as const;

const clampPercent = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

export function MediaDetailsForm({ media, focal, readOnly }: MediaDetailsFormProps) {
  const text = getMessages().admin.media;
  const [state, formAction, pending] = useActionState<MediaActionResult, FormData>(updateMediaDetailsAction, {});
  const [point, setPoint] = useState(focal);
  const isImage = media.kind === "image";

  function pickFocalPoint(event: MouseEvent<HTMLDivElement>) {
    if (readOnly || !isImage) return;
    const box = event.currentTarget.getBoundingClientRect();
    setPoint({ x: clampPercent(((event.clientX - box.left) / box.width) * 100), y: clampPercent(((event.clientY - box.top) / box.height) * 100) });
  }

  // The typed value is read before the state updater runs: React clears `currentTarget` once the handler returns.
  function setAxis(axis: "x" | "y", typed: string) {
    const value = clampPercent(Number(typed));
    setPoint((current) => ({ ...current, [axis]: value }));
  }

  function moveFocalPoint(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (readOnly || !move) return;
    event.preventDefault();
    setPoint((current) => ({ x: clampPercent(current.x + move[0]), y: clampPercent(current.y + move[1]) }));
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="id" value={media.id} />
      <fieldset disabled={readOnly || pending} className="flex flex-col gap-4">
        <TextField
          label={text.fields.alt}
          name="alt"
          required
          defaultValue={media.alt}
          maxLength={200}
          hint={text.fields.altHint}
          error={state.fieldErrors?.alt}
        />
        <SelectField
          label={text.fields.folder}
          name="folder"
          defaultValue={media.folder}
          options={MEDIA_FOLDERS.map((value: PublicMediaFolder) => ({ value, label: text.folders[value] }))}
          className="max-w-sm"
        />

        {isImage ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.focal.title}</h3>
            <p className="text-small text-muted">{text.focal.hint}</p>
            <div
              role="group"
              tabIndex={0}
              aria-label={text.focal.pickerLabel}
              onClick={pickFocalPoint}
              onKeyDown={moveFocalPoint}
              className="relative aspect-video w-full max-w-xl cursor-crosshair overflow-hidden rounded-m border border-border bg-surface-2"
            >
              <MediaImage media={media} sizes="(min-width: 768px) 36rem, 100vw" fit="contain" className="pointer-events-none" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-pill border-2 border-ltdd-noir bg-primary shadow-2"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
              />
            </div>
            <div className="grid max-w-xl grid-cols-2 gap-3">
              <TextField label={text.fields.focalX} name="focalX" type="number" min={0} max={100} value={point.x} onChange={(event) => setAxis("x", event.currentTarget.value)} />
              <TextField label={text.fields.focalY} name="focalY" type="number" min={0} max={100} value={point.y} onChange={(event) => setAxis("y", event.currentTarget.value)} />
            </div>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {CROPS.map((crop) => (
                <li key={crop.key}>
                  <figure className="flex flex-col gap-1">
                    <span className="relative block w-full overflow-hidden rounded-m border border-border bg-surface-2" style={{ aspectRatio: crop.ratio }}>
                      <MediaImage media={{ ...media, alt: "" }} sizes="(min-width: 768px) 12rem, 45vw" focal={point} />
                    </span>
                    <figcaption className="text-caption text-muted">{text.focal.ratios[crop.key]}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <input type="hidden" name="focalX" value={point.x} />
            <input type="hidden" name="focalY" value={point.y} />
          </>
        )}
      </fieldset>

      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
      {readOnly ? null : (
        <div>
          <Button type="submit" disabled={pending}>
            {getMessages().admin.common.save}
          </Button>
        </div>
      )}
    </form>
  );
}
