"use client";

import { FileText } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";

export const CONSENT_UPLOAD_URL = "/api/media/private/consents";

export type ConsentDocumentView = { id: string; name: string; inPrivateFolder: boolean };

// The image-rights agreement is the PDF signed by the ambassador (decision of 16 Dec 2026): uploaded here, kept in a
// private folder, downloaded from the admin only. The field submits the identifier of the document.
// `maxBytes`: the upload limit of the media module, given by the page (the field does not import another module).
export function ConsentDocumentField({ name, current, maxBytes }: { name: string; current: ConsentDocumentView | null; maxBytes: number }) {
  const text = getMessages().consentDocument;
  const megabytes = String(Math.round(maxBytes / (1024 * 1024)));
  const inputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [document, setDocument] = useState<ConsentDocumentView | null>(current);
  const [state, setState] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return setState({ tone: "error", message: text.notPdf });
    if (file.size > maxBytes) return setState({ tone: "error", message: text.tooLarge.replace("{max}", megabytes) });

    setBusy(true);
    setState(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch(CONSENT_UPLOAD_URL, { method: "POST", body: form });
      const body = (await response.json().catch(() => ({}))) as { document?: { id: string; name: string }; message?: string };
      if (!response.ok || !body.document) return setState({ tone: "error", message: body.message ?? text.failed });
      setDocument({ id: body.document.id, name: body.document.name, inPrivateFolder: true });
      setState({ tone: "success", message: text.uploaded });
    } catch {
      setState({ tone: "error", message: text.failed });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2" data-testid="consent-document">
      <input type="hidden" name={name} value={document?.id ?? ""} />
      <label htmlFor={inputId} className="font-heading text-small font-bold uppercase">
        {text.label}
      </label>
      <p className="text-small text-muted">{text.hint.replace("{max}", megabytes)}</p>
      {document ? (
        <p className="flex flex-wrap items-center gap-2 text-small">
          <FileText size={20} strokeWidth={2} aria-hidden="true" />
          {document.inPrivateFolder ? (
            <a href={`${CONSENT_UPLOAD_URL}/${document.id}`} className="underline underline-offset-2" download>
              {text.download.replace("{name}", document.name)}
            </a>
          ) : (
            <span className="text-danger-text" role="alert">
              {text.toRegularize.replace("{name}", document.name)}
            </span>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={() => setDocument(null)}>
            {text.remove}
          </Button>
        </p>
      ) : (
        <p className="text-small text-muted">{text.none}</p>
      )}
      <input ref={fileInput} id={inputId} type="file" accept="application/pdf,.pdf" disabled={busy} onChange={upload} className="min-h-11 text-small" />
      <div aria-live="polite">{state ? <FormMessage tone={state.tone}>{state.message}</FormMessage> : null}</div>
    </div>
  );
}
