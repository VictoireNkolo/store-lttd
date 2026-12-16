"use client";

import { Copy, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { CheckoutDeliveryOptions } from "@/modules/delivery/ports/checkout-delivery";
import { useCart } from "@/shared/contexts/cart-context";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { Button, buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";
import type { CustomerField } from "../../application/submit-order";
import { normalizeCameroonPhone } from "../../application/phone";
import { CartLineItem } from "./cart-line-item";
import { CartReassurance, type CartReassuranceContent } from "./cart-reassurance";
import { OrderConfirmationDialog } from "./order-confirmation-dialog";
import { OrderSummary } from "./order-summary";
import { useCartVerification, type Fulfillment } from "./use-cart-verification";
import { utmForOrder } from "@/shared/utm/utm-storage";

export const ORDERS_URL = "/api/orders";

type CheckoutProps = {
  delivery: CheckoutDeliveryOptions;
  // false = "numéro non configuré" (docs/front-office/06 §6).
  orderingAvailable: boolean;
  contactPhone: string;
  storeHref?: string;
  reassurance?: CartReassuranceContent | null;
  // Best-sellers offered by the page when the cart is empty (rendered by the server, prices included).
  emptySuggestions?: ReactNode;
};

type Submitted = { reference: string; whatsAppMessage: string; whatsAppUrl: string; whatsAppWebUrl: string };
type Step = "cart" | "details" | "done";
type Fields = { name: string; phone: string; email: string; zoneId: string; address: string; note: string; website: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The origin of the visit: the address of the cart, else the utm remembered since the landing (FO-08 §3).
function currentUtm(): Record<string, string> | null {
  return utmForOrder(window.sessionStorage, window.location.search);
}

export function Checkout({ delivery, orderingAvailable, contactPhone, storeHref = "/store", reassurance = null, emptySuggestions = null }: CheckoutProps) {
  const text = getMessages().commerce.checkout;
  const { lines, itemCount, ready, setQuantity, remove, clear } = useCart();
  const singleMode = delivery.deliveryEnabled !== delivery.pickupEnabled;
  const [mode, setMode] = useState<Fulfillment["mode"]>(delivery.deliveryEnabled ? "delivery" : "pickup");
  const [fields, setFields] = useState<Fields>({ name: "", phone: "", email: "", zoneId: "", address: "", note: "", website: "" });
  const [errors, setErrors] = useState<Partial<Record<CustomerField, string>>>({});
  const [step, setStep] = useState<Step>("cart");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<Submitted | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const startedAt = useRef(0);
  const idempotencyKey = useRef("");
  const formRef = useRef<HTMLFormElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const formId = useId();

  useEffect(() => {
    startedAt.current = Date.now();
    idempotencyKey.current = crypto.randomUUID();
  }, []);

  const fulfillment: Fulfillment = { mode, zoneId: mode === "delivery" ? fields.zoneId || null : null };
  const verification = useCartVerification(lines, { enabled: ready && step !== "done", fulfillment: step === "details" ? fulfillment : null });
  const cart = verification.cart;
  const known = verification.status === "ready" && cart !== null;
  const verifiedById = new Map(cart?.lines.map((line) => [line.variantId, line]) ?? []);
  const canContinue = known && cart.valid && orderingAvailable;

  const set = (name: keyof Fields) => (event: { target: { value: string } }) => setFields((current) => ({ ...current, [name]: event.target.value }));

  function validate(): Partial<Record<CustomerField, string>> {
    const found: Partial<Record<CustomerField, string>> = {};
    if (!fields.name.trim()) found.name = text.errors.name;
    if (!normalizeCameroonPhone(fields.phone)) found.phone = text.errors.phone;
    const email = fields.email.trim();
    if ((delivery.emailRequired && !email) || (email && !EMAIL.test(email))) found.email = text.errors.email;
    if (mode === "delivery" && !fields.zoneId) found.zone = text.errors.zone;
    if (mode === "delivery" && delivery.addressRequired && !fields.address.trim()) found.address = text.errors.address;
    return found;
  }

  function focusFirstError(found: Partial<Record<CustomerField, string>>) {
    const first = (["name", "phone", "email", "zone", "address"] as const).find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  // The button only opens the confirmation: nothing is sent to the server before it is validated (FO-06.7).
  function requestConfirmation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !canContinue) return;
    const found = validate();
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      focusFirstError(found);
      return;
    }
    setConfirming(true);
  }

  function cancelConfirmation() {
    setConfirming(false);
    requestAnimationFrame(() => sendButton.current?.focus());
  }

  async function send() {
    if (sending || !canContinue) return;

    // Opened during the click so that the browser allows it; it only gets the WhatsApp address once the
    // order is saved (docs/front-office/06 §4). Closed if the server refuses.
    const popup = window.open("", "_blank");
    setSending(true);
    try {
      const response = await fetch(ORDERS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
          customer: { name: fields.name, phone: fields.phone, email: fields.email },
          fulfillment: { mode, zoneId: fulfillment.zoneId, address: mode === "delivery" ? fields.address : "" },
          customerNote: fields.note,
          idempotencyKey: idempotencyKey.current,
          utm: currentUtm(),
          website: fields.website,
          startedAt: startedAt.current,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as Partial<Submitted> & { error?: string; fields?: CustomerField[] };
      if (!response.ok || !body.reference || !body.whatsAppUrl || !body.whatsAppMessage || !body.whatsAppWebUrl) {
        popup?.close();
        setConfirming(false);
        handleRefusal(body);
        return;
      }
      if (popup) {
        popup.opener = null;
        popup.location.href = body.whatsAppUrl;
      }
      setSubmitted({ reference: body.reference, whatsAppMessage: body.whatsAppMessage, whatsAppUrl: body.whatsAppUrl, whatsAppWebUrl: body.whatsAppWebUrl });
      setStep("done");
      clear();
      idempotencyKey.current = crypto.randomUUID();
      window.scrollTo({ top: 0 });
    } catch {
      popup?.close();
      setConfirming(false);
      setFailure(text.errors.network);
    } finally {
      setSending(false);
    }
  }

  function handleRefusal(body: { error?: string; fields?: CustomerField[] }) {
    if (body.error === "customer" && body.fields) {
      const found = Object.fromEntries(body.fields.map((field) => [field, text.errors[field]]));
      setErrors(found);
      focusFirstError(found);
      return;
    }
    if (body.error === "cart") {
      verification.retry();
      setStep("cart");
      setFailure(text.errors.cartChanged);
      return;
    }
    const messages: Record<string, string> = {
      stock: text.errors.insufficientStock,
      tooMany: text.errors.tooMany,
      tooFast: text.errors.tooFast,
      maintenance: text.errors.maintenance,
      unavailable: text.errors.unavailable.replace("{phone}", contactPhone),
    };
    setFailure(messages[body.error ?? ""] ?? text.errors.network);
  }

  async function copyRecap() {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(submitted.whatsAppMessage);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  const steps: { id: Step; label: string }[] = [
    { id: "cart", label: text.steps.cart },
    { id: "details", label: text.steps.details },
    { id: "done", label: text.steps.whatsApp },
  ];
  const stepIndex = steps.findIndex((candidate) => candidate.id === step);

  if (step === "done" && submitted) {
    return (
      <section className="flex flex-col gap-5 py-6" aria-labelledby={`${formId}-done`}>
        <Steps steps={steps} current={stepIndex} label={text.steps.label} />
        <div className="flex flex-col gap-3 rounded-m border border-success bg-surface p-5" role="status">
          <h1 id={`${formId}-done`} className="font-display text-h2 uppercase leading-tight">
            {text.done.title.replace("{reference}", submitted.reference)}
          </h1>
          <p className="font-heading font-bold">{text.done.instruction}</p>
          <p className="text-small text-muted">{text.done.notSentYet}</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a href={submitted.whatsAppUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("whatsapp")}>
            <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
            {text.done.reopen}
          </a>
          <a href={submitted.whatsAppWebUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline")}>
            {text.done.web}
          </a>
          <Button variant="outline" onClick={copyRecap}>
            <Copy size={20} strokeWidth={2} aria-hidden="true" />
            {text.done.copy}
          </Button>
        </div>
        <div aria-live="polite">
          {copyState === "copied" ? <FormMessage tone="success">{text.done.copied}</FormMessage> : null}
          {copyState === "failed" ? <FormMessage tone="error">{text.done.copyFailed}</FormMessage> : null}
        </div>
        <p className="flex items-center gap-2 text-small">
          <Phone size={20} strokeWidth={2} aria-hidden="true" />
          {text.done.call.replace("{phone}", contactPhone)}
        </p>
        <section className="flex flex-col gap-2">
          <h2 className="font-heading font-bold uppercase">{text.done.recap}</h2>
          <pre className="whitespace-pre-wrap break-words rounded-m border border-border bg-surface p-4 font-body text-small" data-testid="order-recap">
            {submitted.whatsAppMessage}
          </pre>
        </section>
        <Link href={storeHref} className={cn(buttonClasses("ghost"), "self-start")}>
          {text.done.continueShopping}
        </Link>
      </section>
    );
  }

  if (ready && lines.length === 0) {
    return (
      <div className="flex flex-col gap-7 py-9">
        <section className="flex flex-col items-center gap-4 text-center">
          <h1 className="font-display text-h1 uppercase leading-tight">{text.emptyTitle}</h1>
          <p className="max-w-prose text-muted">{text.emptyText}</p>
          <Link href={storeHref} className={buttonClasses("primary")}>
            {getMessages().commerce.cart.goToStore}
          </Link>
        </section>
        {emptySuggestions}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5 py-6">
      <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
      <Steps steps={steps} current={stepIndex} label={text.steps.label} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <ul aria-busy={verification.status === "loading"}>
            {lines.map((line) => (
              <CartLineItem key={line.variantId} line={line} verified={verifiedById.get(line.variantId)} known={known} onQuantity={setQuantity} onRemove={remove} />
            ))}
          </ul>

          {step === "details" ? (
            <form ref={formRef} id={formId} onSubmit={requestConfirmation} noValidate className="flex flex-col gap-4" aria-labelledby={`${formId}-title`}>
              <h2 id={`${formId}-title`} className="font-display text-h3 uppercase">
                {text.detailsTitle}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField label={text.name} name="name" autoComplete="name" required value={fields.name} onChange={set("name")} error={errors.name} />
                <TextField label={text.phone} name="phone" type="tel" autoComplete="tel" inputMode="tel" required hint={text.phoneHint} value={fields.phone} onChange={set("phone")} error={errors.phone} />
                <TextField
                  label={delivery.emailRequired ? text.email : text.emailOptional}
                  name="email"
                  type="email"
                  autoComplete="email"
                  required={delivery.emailRequired}
                  value={fields.email}
                  onChange={set("email")}
                  error={errors.email}
                />
              </div>

              {singleMode ? null : (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 font-heading text-small font-bold uppercase">{text.mode}</legend>
                  <div className="flex flex-wrap gap-4">
                    {(["delivery", "pickup"] as const).map((option) => (
                      <label key={option} className="inline-flex min-h-11 items-center gap-2">
                        <input type="radio" name="mode" value={option} checked={mode === option} onChange={() => setMode(option)} className="size-5 accent-ltdd-jaune" />
                        {option === "delivery" ? text.modeDelivery : text.modePickup}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              {mode === "delivery" ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <SelectField
                    label={text.zone}
                    name="zone"
                    required
                    placeholder={text.zonePlaceholder}
                    value={fields.zoneId}
                    onChange={set("zoneId")}
                    error={errors.zone}
                    options={delivery.zones.map((zone) => ({
                      value: zone.id,
                      label: text.zoneOption
                        .replace("{name}", zone.name)
                        .replace("{fee}", zone.fee === null ? text.feeToConfirm : formatPrice(fcfa(zone.fee)))
                        .replace("{leadTime}", zone.leadTime),
                    }))}
                  />
                  <TextField
                    label={delivery.addressRequired ? text.address : text.addressOptional}
                    name="address"
                    autoComplete="street-address"
                    required={delivery.addressRequired}
                    value={fields.address}
                    onChange={set("address")}
                    error={errors.address}
                  />
                </div>
              ) : (
                <p className="rounded-m border border-border bg-surface p-4 text-small">
                  <span className="block font-heading font-bold uppercase">{text.pickupAddress}</span>
                  {delivery.pickupAddress}
                </p>
              )}

              <TextAreaField label={text.note} name="note" value={fields.note} onChange={set("note")} maxLength={1000} />
              <div className="sr-only" aria-hidden="true">
                <label>
                  {text.honeypot}
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set("website")} />
                </label>
              </div>
              <p className="text-caption text-muted">{text.privacy}</p>
            </form>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 lg:sticky lg:top-4 lg:self-start" aria-label={text.summary}>
          <h2 className="font-heading font-bold uppercase">{text.summary}</h2>
          {known && cart ? <OrderSummary cart={cart} itemCount={itemCount} showDelivery={step === "details"} /> : <p className="text-small text-muted">{getMessages().commerce.cart.checking}</p>}
          {delivery.checkoutNotice ? <p className="whitespace-pre-line text-caption text-muted">{delivery.checkoutNotice}</p> : null}
          <CartReassurance content={reassurance} />
          <div aria-live="polite" className="flex flex-col gap-2">
            {verification.status === "error" ? <FormMessage tone="error">{getMessages().commerce.cart.verifyFailed}</FormMessage> : null}
            {known && !cart.valid ? <FormMessage tone="error">{getMessages().commerce.cart.linesInvalid}</FormMessage> : null}
            {failure ? <FormMessage tone="error">{failure}</FormMessage> : null}
            {!orderingAvailable ? <FormMessage tone="error">{text.errors.unavailable.replace("{phone}", contactPhone)}</FormMessage> : null}
          </div>
          {step === "cart" ? (
            <Button variant="primary" disabled={!canContinue} onClick={() => setStep("details")}>
              {text.continue}
            </Button>
          ) : (
            <Button ref={sendButton} type="submit" form={formId} variant="whatsapp" disabled={!canContinue || sending} aria-disabled={!canContinue || sending}>
              <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
              {sending ? text.sending : text.send}
            </Button>
          )}
        </aside>
      </div>
      {confirming ? (
        <OrderConfirmationDialog
          title={delivery.confirmationTitle}
          checkboxLabel={delivery.confirmationLabel}
          text={delivery.confirmationText}
          busy={sending}
          onConfirm={send}
          onCancel={cancelConfirmation}
        />
      ) : null}
    </section>
  );
}

function Steps({ steps, current, label }: { steps: { id: string; label: string }[]; current: number; label: string }) {
  return (
    <ol className="flex flex-wrap gap-2 text-caption" aria-label={label}>
      {steps.map((item, index) => (
        <li
          key={item.id}
          aria-current={index === current ? "step" : undefined}
          className={cn("rounded-pill border px-3 py-1 font-heading font-bold uppercase", index === current ? "border-primary text-text" : "border-border text-muted")}
        >
          {index + 1}. {item.label}
        </li>
      ))}
    </ol>
  );
}
