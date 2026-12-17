"use client";

import { useActionState, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { CROP_RATIOS, CROP_SCALE, editArea, fitRatio, formatAreaStatus, moveArea, parseTypedPercent, ratioOf, resizeArea, type CropArea, type CropCorner, type CropRatioKey } from "../../application/crop-area";
import { cropMediaAction, type MediaActionResult } from "../in/next/media-actions";

type MediaCropEditorProps = { mediaId: string; revision: number; crop: CropArea | null; defaultRatio: CropRatioKey };

const FULL: CropArea = { left: 0, top: 0, width: CROP_SCALE, height: CROP_SCALE };
const CORNERS: { corner: CropCorner; position: string }[] = [
  { corner: "topLeft", position: "left-0 top-0 cursor-nwse-resize" },
  { corner: "topRight", position: "left-full top-0 cursor-nesw-resize" },
  { corner: "bottomLeft", position: "left-0 top-full cursor-nesw-resize" },
  { corner: "bottomRight", position: "left-full top-full cursor-nwse-resize" },
];
const KEY_STEP = 100;
const KEY_MOVES: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const percent = (value: number) => Math.round(value) / 100;

type Drag = { kind: "move" | CropCorner; x: number; y: number; area: CropArea };

// Manual rectangle crop (decision of 17 Dec 2026): pointer (mouse, touch), keyboard and typed values; the server checks
// the area again and regenerates the files from the original, which is kept.
export function MediaCropEditor({ mediaId, revision, crop, defaultRatio }: MediaCropEditorProps) {
  const text = getMessages().admin.media.crop;
  const [applyState, applyAction, applying] = useActionState<MediaActionResult, FormData>(cropMediaAction, {});
  const [resetState, resetAction, resetting] = useActionState<MediaActionResult, FormData>(cropMediaAction, {});
  const [area, setArea] = useState<CropArea>(crop ?? FULL);
  // Set on the click itself: a second click never sends the same crop twice.
  const [submitting, setSubmitting] = useState(false);
  const busy = submitting || applying || resetting;
  useEffect(() => setSubmitting(false), [applyState, resetState]);
  const [ratioKey, setRatioKey] = useState<CropRatioKey>(crop ? "free" : defaultRatio);
  const [aspect, setAspect] = useState<number | null>(null);
  const [announced, setAnnounced] = useState("");
  const [drafts, setDrafts] = useState<Partial<Record<keyof CropArea, string>>>({});
  const stageRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const hintId = useId();
  const statusId = useId();
  const ratio = CROP_RATIOS[ratioKey];
  const status = formatAreaStatus(text.areaStatus, area);
  const message = resetState.ok ?? applyState.ok;
  const savedCrop = crop ? `${crop.left},${crop.top},${crop.width},${crop.height}` : "";

  // Once saved (applied or cancelled), the area shown is the stored one.
  useEffect(() => {
    const [left = 0, top = 0, width = CROP_SCALE, height = CROP_SCALE] = savedCrop ? savedCrop.split(",").map(Number) : [];
    setArea({ left, top, width, height });
  }, [savedCrop]);
  const error = resetState.error ?? applyState.error;

  function onSourceLoad(image: HTMLImageElement) {
    const sourceAspect = image.naturalWidth / image.naturalHeight;
    setAspect(sourceAspect);
    if (crop) setRatioKey(ratioOf(crop, sourceAspect) ?? "free");
    else if (ratio !== null) setArea(fitRatio(FULL, ratio, sourceAspect));
  }

  // The original may finish loading before hydration, and its load event is then never seen.
  useEffect(() => {
    const image = sourceRef.current;
    if (image?.complete && image.naturalWidth > 0) onSourceLoad(image);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at mount; later loads go through onLoad
  }, []);

  function chooseRatio(key: CropRatioKey) {
    setRatioKey(key);
    const next = CROP_RATIOS[key];
    if (next !== null && aspect !== null) setArea((current) => fitRatio(current, next, aspect));
  }

  function startDrag(kind: Drag["kind"], event: PointerEvent<HTMLElement>) {
    if (aspect === null) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind, x: event.clientX, y: event.clientY, area };
  }

  function drag(event: PointerEvent<HTMLElement>) {
    const start = dragRef.current;
    const box = stageRef.current?.getBoundingClientRect();
    if (!start || !box || aspect === null) return;
    const dx = ((event.clientX - start.x) / box.width) * CROP_SCALE;
    const dy = ((event.clientY - start.y) / box.height) * CROP_SCALE;
    setArea(start.kind === "move" ? moveArea(start.area, dx, dy) : resizeArea(start.area, start.kind, dx, dy, ratio, aspect));
  }

  function endDrag(event: PointerEvent<HTMLElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = KEY_MOVES[event.key];
    if (!move || aspect === null) return;
    event.preventDefault();
    const [dx, dy] = [move[0] * KEY_STEP, move[1] * KEY_STEP];
    const next = event.shiftKey ? resizeArea(area, "bottomRight", dx, dy, ratio, aspect) : moveArea(area, dx, dy);
    setArea(next);
    setAnnounced(formatAreaStatus(text.areaStatus, next));
  }

  // What is being typed stays as typed (an emptied field included) until the field is left.
  function onField(field: keyof CropArea, typed: string) {
    setDrafts((current) => ({ ...current, [field]: typed }));
    const value = parseTypedPercent(typed);
    if (value !== null) setArea((current) => editArea(current, field, value, ratio, aspect ?? 1));
  }

  function leaveField(field: keyof CropArea) {
    setDrafts(({ [field]: _left, ...others }) => others);
  }

  return (
    <div className="flex flex-col gap-4" data-testid="media-crop">
      <h2 className="font-heading text-h4 font-extrabold">{text.title}</h2>
      <p id={hintId} className="text-small text-muted">
        {text.hint} {text.keyboardHint}
      </p>
      <p className="text-small font-semibold">{crop ? text.current : text.none}</p>

      <SelectField
        label={text.ratio}
        value={ratioKey}
        onChange={(event) => chooseRatio(event.currentTarget.value as CropRatioKey)}
        options={(Object.keys(CROP_RATIOS) as CropRatioKey[]).map((key) => ({ value: key, label: text.ratios[key] }))}
        className="max-w-sm"
      />

      <div ref={stageRef} className="relative w-full max-w-xl touch-none select-none overflow-hidden rounded-m bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- the original is served by an authenticated route, never optimised nor cached */}
        <img ref={sourceRef} src={`/api/media/${mediaId}/source?r=${revision}`} alt="" className="block h-auto w-full" draggable={false} onLoad={(event) => onSourceLoad(event.currentTarget)} />
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bg-ltdd-noir/60" style={{ height: `${percent(area.top)}%` }} />
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 bg-ltdd-noir/60" style={{ height: `${100 - percent(area.top + area.height)}%` }} />
        <span aria-hidden="true" className="pointer-events-none absolute left-0 bg-ltdd-noir/60" style={{ top: `${percent(area.top)}%`, height: `${percent(area.height)}%`, width: `${percent(area.left)}%` }} />
        <span aria-hidden="true" className="pointer-events-none absolute right-0 bg-ltdd-noir/60" style={{ top: `${percent(area.top)}%`, height: `${percent(area.height)}%`, width: `${100 - percent(area.left + area.width)}%` }} />
        <div
          role="group"
          tabIndex={0}
          aria-label={text.areaLabel}
          aria-describedby={`${hintId} ${statusId}`}
          data-testid="crop-area"
          className="absolute cursor-move border-2 border-primary outline-none focus-visible:shadow-focus"
          style={{ left: `${percent(area.left)}%`, top: `${percent(area.top)}%`, width: `${percent(area.width)}%`, height: `${percent(area.height)}%` }}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => startDrag("move", event)}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {CORNERS.map(({ corner, position }) => (
            <span
              key={corner}
              aria-hidden="true"
              title={text.corner[corner]}
              data-corner={corner}
              className={`absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center ${position}`}
              onPointerDown={(event) => startDrag(corner, event)}
              onPointerMove={drag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <span className="size-4 rounded-pill border-2 border-ltdd-noir bg-primary" />
            </span>
          ))}
        </div>
      </div>
      <p id={statusId} className="text-caption text-muted">
        {status}
      </p>
      <p aria-live="polite" className="sr-only">
        {announced}
      </p>

      <form action={applyAction} onSubmit={() => setSubmitting(true)} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="id" value={mediaId} />
        <input type="hidden" name="intent" value="apply" />
        <input type="hidden" name="revision" value={revision} />
        {(["left", "top", "width", "height"] as const).map((field) => (
          <input key={field} type="hidden" name={field} value={area[field]} />
        ))}
        <fieldset disabled={busy} className="grid max-w-xl grid-cols-2 gap-3 md:grid-cols-4">
          {(["left", "top", "width", "height"] as const).map((field) => (
            <TextField key={field} label={text.fields[field]} type="number" min={0} max={100} step={0.1} inputMode="decimal" value={drafts[field] ?? percent(area[field])} onChange={(event) => onField(field, event.currentTarget.value)} onBlur={() => leaveField(field)} />
          ))}
        </fieldset>
        <div>
          <Button type="submit" variant="outline" disabled={busy || aspect === null}>
            {text.apply}
          </Button>
        </div>
      </form>
      {crop ? (
        <form action={resetAction} onSubmit={() => setSubmitting(true)}>
          <input type="hidden" name="id" value={mediaId} />
          <input type="hidden" name="intent" value="reset" />
          <input type="hidden" name="revision" value={revision} />
          <Button type="submit" variant="ghost" disabled={busy}>
            {text.reset}
          </Button>
        </form>
      ) : null}
      <div aria-live="polite">
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        {message && !error ? <FormMessage tone="success">{message}</FormMessage> : null}
      </div>
    </div>
  );
}
