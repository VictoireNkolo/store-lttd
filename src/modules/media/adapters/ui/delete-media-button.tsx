"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { FormMessage } from "@/shared/ui/form-message";
import { deleteMediaAction, type MediaActionResult } from "../in/next/media-actions";
import { UsageList } from "./usage-list";

// Deleting a media that is used is refused by the server; the answer lists where it is used (BO-07.6).
export function DeleteMediaButton({ mediaId }: { mediaId: string }) {
  const text = getMessages().admin.media;
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<MediaActionResult, FormData>(deleteMediaAction, {});
  const [confirming, setConfirming] = useState(false);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={mediaId} />
      <Button type="button" variant="danger" disabled={pending} onClick={() => setConfirming(true)} className="self-start">
        {text.delete.submit}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={text.delete.confirmTitle}
        message={text.delete.confirmText}
        confirmLabel={text.delete.submit}
        cancelLabel={getMessages().admin.common.cancel}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          formRef.current?.requestSubmit();
        }}
      />
      <div aria-live="polite" className="flex flex-col gap-2">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.usages ? <UsageList usages={state.usages} renderLink={(href, label) => <Link href={href} className="underline">{label}</Link>} /> : null}
      </div>
    </form>
  );
}
