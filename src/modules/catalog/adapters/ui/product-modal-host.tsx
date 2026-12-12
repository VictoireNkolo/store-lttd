"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useModal } from "@/shared/contexts/modal-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { useDialog } from "@/shared/ui/use-dialog";
import type { ProductDetailView } from "../../application/storefront-types";
import { fetchProduct, type ProductFetcher } from "./product-client";
import { productModalCache } from "./product-modal-cache";
import { ProductModalDialog } from "./product-modal-dialog";

type ProductModalHostProps = { whatsappNumber: string; fetcher?: ProductFetcher };

type Loaded = { slug: string; product: ProductDetailView | null; failed: boolean };

// Shown while the product is read, and when it can not be: the visitor can always close it.
function ModalNotice({ message, onClose, onRetry }: { message: string; onClose: () => void; onRetry?: () => void }) {
  const text = getMessages().product;
  const titleId = useId();
  const container = useRef<HTMLDivElement>(null);
  useDialog(container, onClose);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-bg opacity-80" onClick={onClose} aria-hidden="true" />
      <div ref={container} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="relative flex w-full max-w-md flex-col gap-4 rounded-m border border-border bg-surface p-5">
        <p id={titleId} role="status" className="text-body">
          {message}
        </p>
        <div className="flex gap-2">
          {onRetry ? (
            <Button variant="outline" onClick={onRetry}>
              {text.retry}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose} aria-label={text.close}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// Displays the modal opened from a card or a link, above the page the visitor is on. The product is read from
// the server when it is not already known; the one rendered for a direct address is handed over through the cache.
export function ProductModalHost({ whatsappNumber, fetcher = fetchProduct }: ProductModalHostProps) {
  const { current, close, setProductMode } = useModal();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const slug = current?.slug ?? null;

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    fetcher(slug, controller.signal)
      .then((product) => {
        if (product) productModalCache.set(slug, product);
        setLoaded({ slug, product, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ slug, product: null, failed: true });
      });
    return () => controller.abort();
  }, [slug, attempt, fetcher]);

  if (!current) return null;
  const text = getMessages().product;
  const cached = productModalCache.get(current.slug);
  const fresh = loaded?.slug === current.slug ? loaded : null;
  const product = fresh?.product ?? cached ?? null;

  if (!product) {
    if (fresh) {
      return <ModalNotice message={text.error} onClose={close} onRetry={fresh.failed ? () => setAttempt((value) => value + 1) : undefined} />;
    }
    return <ModalNotice message={text.loading} onClose={close} />;
  }
  return <ProductModalDialog key={product.slug} product={product} mode={current.mode} whatsappNumber={whatsappNumber} onClose={close} onShowDetails={() => setProductMode("full")} />;
}
