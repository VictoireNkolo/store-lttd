"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { useCart } from "@/shared/contexts/cart-context";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { Button, buttonClasses } from "@/shared/ui/button";
import { CartLineItem } from "./cart-line-item";
import { CartReassurance, type CartReassuranceContent } from "./cart-reassurance";
import { useCartVerification } from "./use-cart-verification";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Cart drawer present on every storefront page (docs/front-office/06 §2). Prices and stock come from
// POST /api/cart/verify each time the drawer opens or the cart changes.
export function CartDrawer({ checkoutHref = "/panier", storeHref = "/store", reassurance = null }: { checkoutHref?: string; storeHref?: string; reassurance?: CartReassuranceContent | null }) {
  const text = getMessages().commerce.cart;
  const { lines, itemCount, setQuantity, remove, drawerOpen, closeDrawer } = useCart();
  const verification = useCartVerification(lines, { enabled: drawerOpen });
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  const cart = verification.cart;
  const verifiedById = new Map(cart?.lines.map((line) => [line.variantId, line]) ?? []);
  const known = verification.status === "ready" && cart !== null;
  const blocked = !cart?.valid;

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={text.close} tabIndex={-1} className="absolute inset-0 size-full bg-ltdd-noir/70" onClick={closeDrawer} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-border bg-bg shadow-3"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 id={titleId} className="font-display text-h3 uppercase">
            {text.titleCount.replace("{count}", String(itemCount))}
          </h2>
          <button ref={closeRef} type="button" className="grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text" aria-label={text.close} onClick={closeDrawer}>
            <X size={24} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4">
          {lines.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-9 text-center">
              <p className="font-heading font-bold">{text.empty}</p>
              <p className="text-small text-muted">{text.emptyText}</p>
              <Link href={storeHref} className={buttonClasses("outline")} onClick={closeDrawer}>
                {text.goToStore}
              </Link>
            </div>
          ) : (
            <ul aria-busy={verification.status === "loading"}>
              {lines.map((line) => (
                <CartLineItem key={line.variantId} line={line} verified={verifiedById.get(line.variantId)} known={known} onQuantity={setQuantity} onRemove={remove} compact />
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 ? (
          <footer className="flex flex-col gap-3 border-t border-border p-4">
            <div aria-live="polite" className="min-h-6 text-small">
              {verification.status === "loading" ? <p className="text-muted">{text.checking}</p> : null}
              {verification.status === "error" ? (
                <p className="flex flex-wrap items-center gap-2 text-danger-text">
                  {text.verifyFailed}
                  <Button variant="ghost" size="sm" onClick={verification.retry}>
                    {text.retry}
                  </Button>
                </p>
              ) : null}
              {known && blocked ? <p className="text-danger-text">{text.linesInvalid}</p> : null}
            </div>
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-heading font-bold uppercase">{text.itemsTotal}</span>
              <span className="font-heading text-h4 font-black tabular-nums" data-testid="cart-items-total">
                {known && cart ? formatPrice(fcfa(cart.itemsTotal)) : "—"}
              </span>
            </p>
            <Link href={checkoutHref} onClick={closeDrawer} className={buttonClasses("primary")}>
              {text.checkout}
            </Link>
            <CartReassurance content={reassurance} onNavigate={closeDrawer} />
          </footer>
        ) : null}
      </div>
    </div>
  );
}
