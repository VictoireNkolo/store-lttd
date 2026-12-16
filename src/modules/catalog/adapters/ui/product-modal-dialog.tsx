"use client";

import { Minus, Plus, Ruler, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCart } from "@/shared/contexts/cart-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button, buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { PriceTag } from "@/shared/ui/price-tag";
import { useDialog } from "@/shared/ui/use-dialog";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { ProductShareButton } from "@/modules/social/adapters/ui/product-share-button";
import { notifyLink } from "../../application/notify-link";
import type { ProductBadge, ProductDetailView, StockState } from "../../application/storefront-types";
import { AvailabilityMatrix } from "./availability-matrix";
import { ProductCard } from "./product-card";
import { ProductGallery } from "./product-gallery";
import { SizeGuideDialog } from "./size-guide-dialog";

type ProductModalDialogProps = {
  product: ProductDetailView;
  mode: "full" | "compact";
  whatsappNumber: string;
  onClose: () => void;
  onShowDetails: () => void;
  // Set by the signed preview of the admin: the notice replaces every way of buying, sharing or closing the modal.
  previewNotice?: string;
};

const MAX_QUANTITY = 99;

function initialColorId(product: ProductDetailView): string | null {
  const available = product.colors.find((color) => color.state !== "out") ?? product.colors[0];
  return available?.id ?? null;
}

// The single product modal (FO-04): same template for every product, compact when opened by "Commander".
// The stock, the prices and the availability all come from the server; this component only displays them.
export function ProductModalDialog({ product, mode, whatsappNumber, onClose, onShowDetails, previewNotice }: ProductModalDialogProps) {
  const text = getMessages().product;
  const card = getMessages().store.card;
  const cart = useCart();
  const titleId = useId();
  const container = useRef<HTMLDivElement>(null);
  const [colorId, setColorId] = useState<string | null>(() => initialColorId(product));
  const [size, setSize] = useState<string | null>(() => (product.sizes.length === 1 ? (product.sizes[0] ?? null) : null));
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const full = mode === "full";
  const preview = previewNotice !== undefined;
  const hasSizeGuide = product.sizeGuide !== null || product.sizeGuideHtml !== "";

  useDialog(container, onClose);

  const color = product.colors.find((candidate) => candidate.id === colorId) ?? null;
  const variantsOfColor = useMemo(() => product.variants.filter((variant) => variant.colorId === colorId), [product.variants, colorId]);
  const variant = size ? (variantsOfColor.find((candidate) => candidate.size === size) ?? null) : null;
  const stockLimit = Math.min(variant?.stock ?? 1, MAX_QUANTITY);
  const orderable = product.availability === "available";
  const price = variant?.price ?? product.price;
  const images = color && color.images.length > 0 ? color.images : product.colors.flatMap((candidate) => candidate.images);

  // A size that is not offered, or sold out, for the new color cannot stay selected.
  useEffect(() => {
    if (size && !variantsOfColor.some((candidate) => candidate.size === size && candidate.state !== "out")) setSize(null);
  }, [size, variantsOfColor]);
  useEffect(() => {
    setQuantity((value) => Math.min(Math.max(1, value), Math.max(1, stockLimit)));
  }, [stockLimit]);

  const availabilityKey: "in" | "low" | "out" | "comingSoon" | "unavailable" = (() => {
    if (product.availability !== "available") return product.availability;
    const states: StockState[] = (variant ? [variant] : product.variants).map((candidate) => candidate.state);
    if (states.every((state) => state === "out")) return "out";
    return states.includes("in") ? "in" : "low";
  })();

  const missing = !color ? text.chooseColor : !variant ? text.chooseSize : null;
  const canAct = orderable && variant !== null && variant.stock > 0 && color !== null;
  const notify = notifyLink(whatsappNumber, text.notifyMessage, product);

  function addToCart(): boolean {
    if (preview || !canAct || !variant || !color) return false;
    cart.add({ variantId: variant.id, ref: product.ref, color: color.name, size: variant.size, quantity });
    return true;
  }

  // The order itself is made in the cart drawer (summary, customer details, WhatsApp message).
  function order() {
    if (!addToCart()) return;
    onClose();
    setTimeout(cart.openDrawer, 0);
  }

  function addAndKeepBrowsing() {
    if (!addToCart()) return;
    setAdded(true);
    cart.openDrawer();
  }

  const badgeLabels = (badge: ProductBadge) => card.badges[badge];

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center md:items-center md:p-5">
      <div className="absolute inset-0 bg-bg opacity-80" onClick={preview ? undefined : onClose} aria-hidden="true" data-testid="modal-scrim" />
      <div
        ref={container}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-mode={mode}
        className={cn("relative flex w-full flex-col overflow-y-auto bg-surface md:max-h-full md:rounded-m md:border md:border-border md:shadow-3", full ? "md:max-w-6xl" : "md:max-w-3xl")}
      >
        {preview ? (
          <p role="status" className="border-b border-primary bg-surface-2 px-4 py-3 text-small font-semibold">
            {previewNotice}
          </p>
        ) : (
          <button type="button" onClick={onClose} aria-label={text.close} className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-pill bg-bg text-text hover:bg-surface-2">
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        )}

        <div className={cn("grid gap-5 p-4 md:p-6", full ? "md:grid-cols-2" : "md:grid-cols-5")}>
          <div className={full ? undefined : "md:col-span-2"}>
            <ProductGallery key={color?.id ?? "none"} images={full ? images : images.slice(0, 1)} productName={product.name} showThumbnails={full} />
          </div>

          <div className={cn("flex flex-col gap-4", full ? undefined : "md:col-span-3")}>
            <header className="flex flex-col gap-2 pr-11">
              <div className="flex flex-wrap items-center gap-2 font-heading text-caption font-bold uppercase tracking-widest text-muted">
                {product.series ? (
                  <Link href={`/series/${product.series.slug}`} className="hover:text-text">
                    {product.series.name}
                  </Link>
                ) : null}
                {product.series ? <span aria-hidden="true">·</span> : null}
                <span>{product.brand.name}</span>
              </div>
              <h2 id={titleId} className="font-display text-h1 uppercase leading-tight">
                {product.name}
              </h2>
              <p className="text-small text-muted">{text.reference.replace("{ref}", product.ref)}</p>
              {product.badges.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {product.badges.map((badge) => (
                    <li key={badge} className="rounded-pill bg-surface-2 px-2 py-1 font-heading text-caption font-bold uppercase tracking-wider">
                      {badgeLabels(badge)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </header>
            {preview ? null : <ProductShareButton product={{ id: product.id, slug: product.slug, name: product.name, brand: product.brand.name, price }} showLabel className="self-start" />}

            <div className="flex flex-col gap-1">
              <PriceTag price={price} size="lg" showEnd />
              <p className={cn("text-small font-semibold", availabilityKey === "in" ? "text-success" : availabilityKey === "low" ? "text-text" : "text-danger-text")} data-testid="availability">
                {text.availability[availabilityKey]}
              </p>
            </div>

            {full && product.descriptionHtml ? <div className="rich-text text-body text-muted" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} /> : null}

            {orderable ? (
              <>
                <fieldset className="flex flex-col gap-2">
                  <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">
                    {text.color}
                    {color ? <span className="ml-2 normal-case tracking-normal text-text">{color.name}</span> : null}
                  </legend>
                  <ul className="flex flex-wrap gap-2">
                    {product.colors.map((candidate) => (
                      <li key={candidate.id}>
                        <button
                          type="button"
                          onClick={() => setColorId(candidate.id)}
                          aria-pressed={candidate.id === colorId}
                          aria-label={candidate.state === "out" ? text.colorSoldOut.replace("{name}", candidate.name) : candidate.name}
                          title={candidate.name}
                          className={cn("relative grid size-11 place-items-center rounded-pill border-2", candidate.id === colorId ? "border-primary" : "border-border")}
                        >
                          <span className="size-6 rounded-pill border border-border" style={{ backgroundColor: candidate.hex }} />
                          {candidate.state === "out" ? <span aria-hidden="true" className="absolute h-0.5 w-6 rotate-45 bg-text" /> : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </fieldset>

                <fieldset className="flex flex-col gap-2">
                  <legend className="flex w-full items-center justify-between font-heading text-caption font-bold uppercase tracking-widest text-muted">
                    <span>{text.size}</span>
                    {hasSizeGuide ? (
                      <button type="button" onClick={() => setGuideOpen(true)} className="inline-flex min-h-11 items-center gap-2 normal-case tracking-normal text-text underline">
                        <Ruler size={16} strokeWidth={2} aria-hidden="true" />
                        {text.sizeGuide}
                      </button>
                    ) : null}
                  </legend>
                  <ul className="flex flex-wrap gap-2">
                    {product.sizes.map((candidate) => {
                      const offered = variantsOfColor.find((item) => item.size === candidate);
                      const disabled = !offered || offered.state === "out";
                      return (
                        <li key={candidate}>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => setSize(candidate)}
                            aria-pressed={candidate === size}
                            aria-label={!offered || offered.state === "out" ? text.sizeSoldOut.replace("{size}", candidate) : offered.state === "low" ? text.sizeLow.replace("{size}", candidate) : candidate}
                            className={cn(
                              "min-h-11 min-w-11 rounded-s border px-3 font-heading text-small font-bold",
                              candidate === size ? "border-primary bg-primary text-on-primary" : "border-border bg-transparent text-text",
                              disabled ? "text-disabled line-through" : undefined,
                            )}
                          >
                            {candidate}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>

                <div className="flex items-center gap-3">
                  <span className="font-heading text-caption font-bold uppercase tracking-widest text-muted" id={`${titleId}-quantity`}>
                    {text.quantity}
                  </span>
                  <div className="inline-flex items-center rounded-s border border-border" role="group" aria-labelledby={`${titleId}-quantity`}>
                    <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} disabled={quantity <= 1} aria-label={text.quantityLess} className="grid size-11 place-items-center disabled:opacity-50">
                      <Minus size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <output aria-live="polite" className="min-w-11 text-center font-heading font-bold tabular-nums">
                      {quantity}
                    </output>
                    <button type="button" onClick={() => setQuantity((value) => Math.min(stockLimit, value + 1))} disabled={quantity >= stockLimit} aria-label={text.quantityMore} className="grid size-11 place-items-center disabled:opacity-50">
                      <Plus size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                  {variant ? <span className="text-small text-muted">{text.quantityMax.replace("{count}", String(stockLimit))}</span> : null}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button variant="whatsapp" onClick={order} disabled={preview || !canAct} className="btn-coin">
                      {text.order}
                    </Button>
                    <Button variant="primary" onClick={addAndKeepBrowsing} disabled={preview || !canAct}>
                      {text.addToCart}
                    </Button>
                  </div>
                  <p role="status" className="min-h-6 text-small text-muted">
                    {added ? text.added : missing && !canAct ? missing : ""}
                  </p>
                </div>
              </>
            ) : notify && !preview ? (
              <a href={notify} target="_blank" rel="noopener noreferrer" className={buttonClasses("whatsapp", "md", "self-start")}>
                {text.notify}
              </a>
            ) : null}

            {!full ? (
              <button type="button" onClick={onShowDetails} className="self-start text-small font-semibold underline">
                {text.allDetails}
              </button>
            ) : null}

            {full ? (
              <>
                {product.attributes.length > 0 ? (
                  <section aria-labelledby={`${titleId}-features`} className="flex flex-col gap-2">
                    <h3 id={`${titleId}-features`} className="font-heading text-h4 font-extrabold uppercase">
                      {text.features}
                    </h3>
                    <dl className="flex flex-col gap-1 text-small">
                      {product.attributes.map((attribute) => (
                        <div key={attribute.label} className="flex gap-4">
                          <dt className="w-40 shrink-0 text-muted">{attribute.label}</dt>
                          <dd>{attribute.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ) : null}
                <section aria-labelledby={`${titleId}-delivery`} className="flex flex-col gap-1">
                  <h3 id={`${titleId}-delivery`} className="font-heading text-h4 font-extrabold uppercase">
                    {text.delivery}
                  </h3>
                  <p className="text-small text-muted">{text.deliveryText}</p>
                </section>
                {product.wornBy.length > 0 ? (
                  <section aria-labelledby={`${titleId}-worn`} className="flex flex-col gap-2" data-slot="worn-by">
                    <h3 id={`${titleId}-worn`} className="font-heading text-h4 font-extrabold uppercase">
                      {text.wornBy}
                    </h3>
                    <ul className="flex flex-wrap gap-3">
                      {product.wornBy.map((person) => (
                        <li key={person.href}>
                          <Link href={person.href} className="flex min-h-11 items-center gap-2">
                            {person.portrait ? (
                              <span className="relative block size-11 overflow-hidden rounded-pill">
                                <MediaImage media={person.portrait} sizes="44px" />
                              </span>
                            ) : null}
                            <span className="text-small font-semibold">{person.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            ) : null}
          </div>
        </div>

        {full ? (
          <div className="flex flex-col gap-6 border-t border-border p-4 md:p-6">
            {product.colors.length > 0 && product.sizes.length > 0 ? <AvailabilityMatrix product={product} /> : null}
            {product.related.length > 0 ? (
              <section aria-labelledby={`${titleId}-related`} className="flex flex-col gap-4">
                <h3 id={`${titleId}-related`} className="font-heading text-h4 font-extrabold uppercase">
                  {text.related}
                </h3>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {product.related.map((related) => (
                    <ProductCard key={related.id} product={related} sizes="(min-width: 768px) 15vw, 45vw" />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
      {guideOpen && hasSizeGuide ? <SizeGuideDialog guide={product.sizeGuide} html={product.sizeGuideHtml} onClose={() => setGuideOpen(false)} /> : null}
    </div>
  );
}
