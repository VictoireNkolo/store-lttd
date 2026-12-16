"use client";

import { Upload } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import type { PublicMediaFolder } from "../../application/media";
import type { MediaSummary } from "../../ports/media-summary";

type UploadItem = { key: number; name: string; progress: number; state: "uploading" | "done" | "error"; message: string };

type UploadZoneProps = {
  folder: PublicMediaFolder;
  // Alternative text sent with every file (the media picker requires one for the file it uploads).
  alt?: string;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  onUploaded?: (media: MediaSummary) => void;
  onSettled?: (uploadedCount: number) => void;
};

const ACCEPTED = "image/jpeg,image/png,image/webp,image/svg+xml,application/pdf";

type SendResult = { media: MediaSummary } | { error: string };

// One request per file (XMLHttpRequest: the only way to show a real progress bar), so that each file is accepted or refused on its own.
function sendFile(file: File, fields: { folder: PublicMediaFolder; alt: string }, onProgress: (percent: number) => void): Promise<SendResult> {
  const text = getMessages().admin;
  return new Promise((resolve) => {
    const form = new FormData();
    form.set("file", file);
    form.set("folder", fields.folder);
    form.set("alt", fields.alt);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/media");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => resolve({ error: text.common.unexpected });
    request.onload = () => {
      try {
        const body = JSON.parse(request.responseText) as { media?: MediaSummary; message?: string };
        resolve(request.status === 201 && body.media ? { media: body.media } : { error: body.message ?? text.common.unexpected });
      } catch {
        resolve({ error: text.common.unexpected });
      }
    };
    request.send(form);
  });
}

export function UploadZone({ folder, alt = "", multiple = true, disabled, label, onUploaded, onSettled }: UploadZoneProps) {
  const text = getMessages().admin.media;
  const inputId = useId();
  const counter = useRef(0);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const patch = (key: number, changes: Partial<UploadItem>) => setUploads((current) => current.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  async function uploadAll(files: File[]) {
    if (files.length === 0 || busy) return;
    setBusy(true);
    const entries = files.map((file) => ({ file, key: (counter.current += 1) }));
    setUploads(entries.map(({ file, key }) => ({ key, name: file.name, progress: 0, state: "uploading", message: text.uploading.replace("{name}", file.name) })));

    let uploaded = 0;
    for (const { file, key } of entries) {
      const result = await sendFile(file, { folder, alt }, (progress) => patch(key, { progress }));
      if ("media" in result) {
        uploaded += 1;
        patch(key, { progress: 100, state: "done", message: text.uploaded.replace("{name}", file.name) });
        onUploaded?.(result.media);
      } else {
        patch(key, { state: "error", message: text.uploadFailed.replace("{name}", file.name).replace("{reason}", result.error) });
      }
    }
    setBusy(false);
    onSettled?.(uploaded);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    void uploadAll([...event.dataTransfer.files].slice(0, multiple ? undefined : 1));
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn("flex flex-col gap-3 rounded-m border border-dashed border-border p-4", dragging ? "border-primary bg-surface-2" : "bg-surface")}
    >
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={inputId} className={cn(buttonClasses("outline"), "cursor-pointer", (disabled || busy) && "pointer-events-none opacity-50")}>
          <Upload size={20} strokeWidth={2} aria-hidden="true" />
          {label ?? text.upload}
        </label>
        <input
          id={inputId}
          type="file"
          accept={ACCEPTED}
          multiple={multiple}
          disabled={disabled || busy}
          className="sr-only"
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            void uploadAll(files);
          }}
        />
        <p className="text-small text-muted">{text.dropzone}</p>
      </div>

      <ul className="flex flex-col gap-2" aria-live="polite">
        {uploads.map((upload) => (
          <li key={upload.key} className="flex flex-col gap-1">
            <span className={cn("text-small", upload.state === "error" ? "text-danger-text" : "text-text")} role={upload.state === "error" ? "alert" : undefined}>
              {upload.message}
            </span>
            {upload.state === "uploading" ? <progress value={upload.progress} max={100} aria-label={upload.name} className="h-2 w-full accent-ltdd-jaune" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
