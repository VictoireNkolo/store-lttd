"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { FormMessage } from "@/shared/ui/form-message";

// Replaces the file but keeps the identifier: every content that uses the media is updated (BO-07 §5).
export function ReplaceFileForm({ mediaId }: { mediaId: string }) {
  const text = getMessages().admin.media;
  const router = useRouter();
  const inputId = useId();
  const [state, setState] = useState<{ tone: "error" | "success"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function replace(file: File) {
    setBusy(true);
    setState(null);
    const form = new FormData();
    form.set("file", file);
    try {
      const response = await fetch(`/api/media/${encodeURIComponent(mediaId)}/file`, { method: "PUT", body: form });
      const body = (await response.json()) as { message?: string };
      if (response.ok) {
        setState({ tone: "success", message: text.replace.done });
        router.refresh();
      } else {
        setState({ tone: "error", message: body.message ?? getMessages().admin.common.unexpected });
      }
    } catch {
      setState({ tone: "error", message: getMessages().admin.common.unexpected });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.replace.title}</h3>
      <p className="text-small text-muted">{text.replace.hint}</p>
      <label htmlFor={inputId} className={cn(buttonClasses("outline"), "cursor-pointer self-start", busy && "pointer-events-none opacity-50")}>
        {text.replace.submit}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/svg+xml,application/pdf"
        disabled={busy}
        className="sr-only"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void replace(file);
        }}
      />
      <div aria-live="polite">{state ? <FormMessage tone={state.tone}>{state.message}</FormMessage> : null}</div>
    </div>
  );
}
