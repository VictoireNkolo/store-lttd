"use client";

import { useEffect, useId, useRef } from "react";
import { Button, type ButtonVariant } from "./button";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  // Red by default (deletions); a neutral one for the actions that are not destructive.
  confirmVariant?: ButtonVariant;
};

// Native modal dialog: focus trap, Escape and focus return come from the browser (BO-03 §4).
export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel, onConfirm, onCancel, confirmVariant = "danger" }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // One pair of identifiers per dialog: a page holds several (leave alert, bulk bar, row actions), and a shared
  // identifier would name every one of them after the first.
  const id = useId();
  const titleId = `${id}-title`;
  const messageId = `${id}-message`;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="w-full max-w-md rounded-m border border-border bg-surface p-6 text-text shadow-3 backdrop:bg-ltdd-noir/70"
    >
      <h2 id={titleId} className="mb-2 font-heading text-h4 font-extrabold">
        {title}
      </h2>
      <p id={messageId} className="mb-5 text-small text-muted">
        {message}
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} autoFocus>
          {cancelLabel}
        </Button>
        <Button variant={confirmVariant} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
