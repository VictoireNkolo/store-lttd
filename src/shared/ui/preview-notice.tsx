import { getMessages } from "@/shared/i18n/messages";

// Notice on top of every signed preview of the storefront (BO-03.5, decision of 17 Dec 2026).
export function PreviewNotice() {
  return (
    <p role="status" className="rounded-m border border-border bg-surface-2 px-4 py-3 text-small text-muted" data-testid="preview-banner">
      {getMessages().adminTools.preview.banner}
    </p>
  );
}

// An expired, forged or unsigned preview link: nothing of the item is shown.
export function PreviewExpired({ configured }: { configured: boolean }) {
  const text = getMessages().adminTools.preview;
  return (
    <section className="mx-auto flex max-w-container flex-col gap-4 px-4 py-9" data-testid="preview-expired">
      <p role="alert" className="rounded-m border border-border bg-surface-2 px-4 py-3">
        {configured ? text.expired : text.unavailable}
      </p>
    </section>
  );
}
