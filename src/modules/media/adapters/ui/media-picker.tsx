"use client";

import { ArrowLeft, ArrowRight, ImagePlus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";
import { MEDIA_FOLDERS, type PublicMediaFolder, type MediaKind } from "../../application/media";
import type { MediaSummary } from "../../ports/media-summary";
import { MediaImage } from "./media-image";
import { UploadZone } from "./upload-zone";

type MediaPickerProps = {
  // Name of the hidden fields (one per selected media, in order): the picker works inside any form.
  name: string;
  label: string;
  initial: MediaSummary[];
  multiple?: boolean;
  // Folder shown first and used for the files uploaded from the picker.
  folder?: PublicMediaFolder;
  // One kind, or several (a logo accepts raster images and SVG files).
  kind?: MediaKind | readonly MediaKind[];
  readOnly?: boolean;
  onChange?: (selected: MediaSummary[]) => void;
};

type PickerItem = MediaSummary & { usageCount: number };
type Listing = { items: PickerItem[]; page: number; pageCount: number };

const stopEnter = (event: React.KeyboardEvent) => {
  if (event.key === "Enter") event.preventDefault();
};

function PickerDialog({ onClose, onValidate, initial, multiple, folder, kind }: Pick<MediaPickerProps, "multiple" | "folder" | "kind"> & { initial: MediaSummary[]; onClose: () => void; onValidate: (selected: MediaSummary[]) => void }) {
  const text = getMessages().admin.media;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [staged, setStaged] = useState<MediaSummary[]>(initial);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<PublicMediaFolder | "">(folder ?? "");
  const [page, setPage] = useState(1);
  const [listing, setListing] = useState<Listing | null>(null);
  const [failed, setFailed] = useState(false);
  const [uploadAlt, setUploadAlt] = useState("");
  const [reload, setReload] = useState(0);
  // A string, so that an array of kinds rebuilt by a parent render does not reload the list.
  const kinds = kind ? [kind].flat().join(",") : "";

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    // The dialog is removed from the page when it closes: give the focus back to the button that opened it.
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set("q", query);
    if (folderFilter) params.set("folder", folderFilter);
    if (kinds) params.set("kind", kinds);
    setFailed(false);
    fetch(`/api/media?${params}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("request failed");
        const body = (await response.json()) as Listing;
        setListing(body);
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
      });
    return () => controller.abort();
  }, [page, query, folderFilter, kinds, reload]);

  const isSelected = (id: string) => staged.some((item) => item.id === id);

  function toggle(item: MediaSummary) {
    if (!multiple) return setStaged([item]);
    setStaged((current) => (current.some((candidate) => candidate.id === item.id) ? current.filter((candidate) => candidate.id !== item.id) : [...current, item]));
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="media-picker-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto flex max-h-screen w-full max-w-4xl flex-col gap-4 overflow-y-auto rounded-m border border-border bg-surface p-4 text-text shadow-3 backdrop:bg-ltdd-noir/70 md:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="media-picker-title" className="font-heading text-h4 font-extrabold">
          {text.picker.title}
        </h2>
        <Button variant="ghost" onClick={onClose} aria-label={text.picker.close}>
          <X size={20} strokeWidth={2} aria-hidden="true" />
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <TextField label={text.searchLabel} type="search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} onKeyDown={stopEnter} placeholder={text.searchPlaceholder} />
        <SelectField
          label={text.filters.folder}
          value={folderFilter}
          onChange={(event) => {
            setFolderFilter(event.currentTarget.value as PublicMediaFolder | "");
            setPage(1);
          }}
          placeholder={text.folders.all}
          options={MEDIA_FOLDERS.map((value) => ({ value, label: text.folders[value] }))}
        />
      </div>

      <div aria-live="polite" className="min-h-11">
        {failed ? <p className="text-small text-danger-text">{text.picker.loadFailed}</p> : null}
        {!listing && !failed ? <p className="text-small text-muted">{text.picker.loading}</p> : null}
        {listing && listing.items.length === 0 ? <p className="text-small text-muted">{text.picker.empty}</p> : null}
      </div>

      {listing && listing.items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {listing.items.map((item) => {
            const usable = item.alt.trim() !== "";
            const selected = isSelected(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!usable}
                  aria-pressed={selected}
                  aria-label={text.picker.select.replace("{name}", item.originalName)}
                  onClick={() => toggle(item)}
                  className={cn(
                    "flex w-full flex-col overflow-hidden rounded-m border-2 bg-surface-2 text-left disabled:cursor-not-allowed disabled:opacity-60",
                    selected ? "border-primary" : "border-border",
                  )}
                >
                  <span className="relative block aspect-square w-full">
                    <MediaImage media={item} sizes="(min-width: 768px) 12rem, 45vw" fit={item.folder === "brand" || item.folder === "partners" ? "contain" : "cover"} />
                  </span>
                  <span className="flex flex-col gap-1 p-2">
                    <span className="truncate text-caption">{item.originalName}</span>
                    {usable ? null : <span className="text-caption text-danger-text">{text.picker.needsAlt}</span>}
                    {selected ? <StatusBadge tone="primary">{text.picker.chosen}</StatusBadge> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {listing && listing.pageCount > 1 ? (
        <nav aria-label={text.picker.title} className="flex items-center justify-between gap-3">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
            {text.picker.previous}
          </Button>
          <span className="text-small text-muted">{getMessages().admin.common.pageOf.replace("{page}", String(listing.page)).replace("{count}", String(listing.pageCount))}</span>
          <Button variant="outline" disabled={page >= listing.pageCount} onClick={() => setPage((current) => current + 1)}>
            {text.picker.next}
          </Button>
        </nav>
      ) : null}

      <details className="rounded-m border border-border p-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{text.picker.uploadTitle}</summary>
        <div className="mt-3 flex flex-col gap-3">
          <TextField label={text.picker.uploadAlt} value={uploadAlt} onChange={(event) => setUploadAlt(event.currentTarget.value)} onKeyDown={stopEnter} maxLength={200} required />
          <UploadZone
            folder={folderFilter || folder || "products"}
            alt={uploadAlt.trim()}
            multiple={false}
            disabled={uploadAlt.trim() === ""}
            label={text.picker.uploadSubmit}
            onUploaded={(created) => {
              toggle(created);
              setUploadAlt("");
              setReload((current) => current + 1);
            }}
          />
        </div>
      </details>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <p className="text-small text-muted" aria-live="polite">
          {text.picker.selected.replace("{count}", String(staged.length))}
        </p>
        <Button onClick={() => onValidate(staged)}>{text.picker.validate}</Button>
      </div>
    </dialog>,
    document.body,
  );
}

export function MediaPicker({ name, label, initial, multiple = true, folder, kind, readOnly = false, onChange }: MediaPickerProps) {
  const text = getMessages().admin.media.picker;
  const labelId = useId();
  const [selected, setSelected] = useState<MediaSummary[]>(initial);
  const [open, setOpen] = useState(false);

  function commit(next: MediaSummary[]) {
    setSelected(next);
    onChange?.(next);
  }

  function move(index: number, offset: number) {
    const next = [...selected];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + offset, 0, item);
    commit(next);
  }

  return (
    <div className="flex flex-col gap-3" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="font-heading text-caption font-bold uppercase tracking-widest text-muted">
        {label}
      </p>
      {selected.map((item) => (
        <input key={item.id} type="hidden" name={name} value={item.id} />
      ))}

      {selected.length === 0 ? (
        <p className="text-small text-muted">{text.none}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          {selected.map((item, index) => (
            <li key={item.id} className="flex flex-col overflow-hidden rounded-m border border-border bg-surface-2">
              <span className="relative block aspect-square w-full">
                <MediaImage media={item} sizes="(min-width: 1280px) 10rem, (min-width: 768px) 20vw, 45vw" />
              </span>
              <span className="truncate px-2 pt-2 text-caption">{item.originalName}</span>
              {multiple && index === 0 ? <span className="px-2 text-caption text-muted">{text.main}</span> : null}
              {readOnly ? null : (
                <span className={cn("flex items-center p-1", multiple ? "justify-between" : "justify-center")}>
                  {multiple ? (
                    <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => move(index, -1)} aria-label={text.moveEarlier.replace("{name}", item.originalName)}>
                      <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
                    </Button>
                  ) : null}
                  <Button variant="ghost" size="sm" onClick={() => commit(selected.filter((candidate) => candidate.id !== item.id))} aria-label={text.remove.replace("{name}", item.originalName)}>
                    <X size={20} strokeWidth={2} aria-hidden="true" />
                  </Button>
                  {multiple ? (
                    <Button variant="ghost" size="sm" disabled={index === selected.length - 1} onClick={() => move(index, 1)} aria-label={text.moveLater.replace("{name}", item.originalName)}>
                      <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
                    </Button>
                  ) : null}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {readOnly ? null : (
        <Button variant="outline" onClick={() => setOpen(true)} className="self-start">
          <ImagePlus size={20} strokeWidth={2} aria-hidden="true" />
          {selected.length > 0 ? text.change : text.choose}
        </Button>
      )}

      {open ? (
        <PickerDialog
          initial={selected}
          multiple={multiple}
          folder={folder}
          kind={kind}
          onClose={() => setOpen(false)}
          onValidate={(next) => {
            commit(next);
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
