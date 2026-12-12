"use client";

import { useEffect, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button, buttonClasses } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/select-field";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";
import { CONTACT_LIMITS } from "../../application/contact-message";
import { buildContactWhatsAppMessage } from "../../application/contact-whatsapp";

type ContactFormProps = {
  // Subjects of the administrable list (BO-07 §2), without "Autre demande" which is always offered.
  subjects: string[];
  // `?objet=` of the URL: preselected when it is in the list, otherwise placed in the free field.
  presetSubject: string;
  // Page or button that sent the visitor here (admin: origin of the message).
  source: string;
  buttonLabel: string;
  notice: string;
  redirectDelaySeconds: number;
  // Number shown when WhatsApp cannot be opened.
  fallbackPhone: string;
};

type Step = "form" | "preview" | "sending" | "redirect" | "opened";
type Recorded = { reference: string; whatsAppUrl: string; whatsAppWebUrl: string; whatsAppMessage: string };
type Errors = Partial<Record<"name" | "subject" | "otherSubject" | "message", string>>;

const ERROR_BY_CODE: Record<string, "rateLimited" | "notConfigured" | "unavailable"> = {
  CONTACT_RATE_LIMITED: "rateLimited",
  CONTACT_WHATSAPP_NOT_CONFIGURED: "notConfigured",
  MAINTENANCE: "unavailable",
};

function newKey(): string {
  return crypto.randomUUID();
}

// docs/front-office/07 §6: form → preview → the server records the message → 3 s countdown → WhatsApp.
export function ContactForm({ subjects, presetSubject, source, buttonLabel, notice, redirectDelaySeconds, fallbackPhone }: ContactFormProps) {
  const text = getMessages().contentPages.storefront.contact;
  const otherLabel = text.otherSubject;
  const options = subjects.includes(otherLabel) ? subjects : [...subjects, otherLabel];
  const presetInList = options.includes(presetSubject);

  const [name, setName] = useState("");
  const [subject, setSubject] = useState(presetInList ? presetSubject : presetSubject ? otherLabel : (options[0] ?? otherLabel));
  const [otherSubject, setOtherSubject] = useState(presetSubject && !presetInList ? presetSubject : "");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<Step>("form");
  const [failure, setFailure] = useState("");
  const [recorded, setRecorded] = useState<Recorded | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(redirectDelaySeconds);
  const [copied, setCopied] = useState(false);
  // A confirmation of the same content reuses the key (no duplicate); an edited message gets a new one.
  const idempotency = useRef({ key: newKey(), payload: "" });
  const honeypot = useRef<HTMLInputElement>(null);

  const finalSubject = subject === otherLabel ? otherSubject.trim() : subject;
  const preview = buildContactWhatsAppMessage({ name: name.trim(), subject: finalSubject, message: message.trim(), reference: null });

  function validate(): Errors {
    const found: Errors = {};
    if (name.trim().length < CONTACT_LIMITS.nameMin || name.trim().length > CONTACT_LIMITS.nameMax) found.name = text.errors.nameLength;
    if (!finalSubject) found[subject === otherLabel ? "otherSubject" : "subject"] = text.errors.subjectRequired;
    if (message.trim().length < CONTACT_LIMITS.messageMin || message.trim().length > CONTACT_LIMITS.messageMax) found.message = text.errors.messageLength;
    return found;
  }

  function goToPreview() {
    const found = validate();
    setErrors(found);
    setFailure("");
    if (Object.keys(found).length === 0) setStep("preview");
  }

  async function confirm() {
    setStep("sending");
    setFailure("");
    const payload = JSON.stringify({ name: name.trim(), subject: finalSubject, message: message.trim() });
    if (idempotency.current.payload !== payload) idempotency.current = { key: newKey(), payload };

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), subject: finalSubject, message: message.trim(), source, idempotencyKey: idempotency.current.key, website: honeypot.current?.value ?? "" }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { code?: string };
        const known = body.code ? ERROR_BY_CODE[body.code] : undefined;
        setFailure(known ? text.errors[known] : text.errors.unexpected);
        setStep("preview");
        return;
      }
      // The browser leaves for WhatsApp only now that the server has recorded the message.
      setRecorded((await response.json()) as Recorded);
      setSecondsLeft(redirectDelaySeconds);
      setStep("redirect");
    } catch {
      setFailure(text.errors.unexpected);
      setStep("preview");
    }
  }

  useEffect(() => {
    if (step !== "redirect" || !recorded) return;
    if (secondsLeft <= 0) {
      setStep("opened");
      window.location.assign(recorded.whatsAppUrl);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [step, secondsLeft, recorded]);

  async function copyMessage() {
    if (!recorded) return;
    await navigator.clipboard.writeText(recorded.whatsAppMessage).catch(() => undefined);
    setCopied(true);
  }

  if ((step === "redirect" || step === "opened") && recorded) {
    return (
      <div className="flex flex-col gap-4 rounded-m border border-border bg-surface p-5" aria-live="polite">
        <p className="font-heading text-h4 font-extrabold">{step === "opened" ? text.redirectingNow : text.redirecting.replace("{seconds}", String(secondsLeft))}</p>
        <p className="text-small text-muted">{text.recorded.replace("{reference}", recorded.reference)}</p>
        <div className="flex flex-wrap gap-3">
          <a
            href={recorded.whatsAppUrl}
            onClick={() => setStep("opened")}
            className={buttonClasses("whatsapp")}
          >
            {text.openNow}
          </a>
          {step === "redirect" ? (
            <Button variant="outline" onClick={() => setStep("form")}>
              {text.cancel}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setStep("form")}>
              {text.edit}
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <p className="font-semibold">{text.fallbackTitle}</p>
          <div className="flex flex-wrap items-center gap-3">
            <a href={recorded.whatsAppWebUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline")}>
              {text.openWeb}
            </a>
            <Button variant="outline" onClick={copyMessage}>
              {text.copy}
            </Button>
            {copied ? <span role="status" className="text-small text-muted">{text.copied}</span> : null}
          </div>
          {fallbackPhone ? <p className="text-small text-muted">{text.callUs.replace("{phone}", fallbackPhone)}</p> : null}
        </div>
      </div>
    );
  }

  if (step === "preview" || step === "sending") {
    return (
      <div className="flex flex-col gap-4 rounded-m border border-border bg-surface p-5">
        <h2 className="font-heading text-h4 font-extrabold">{text.previewTitle}</h2>
        <p className="text-small text-muted">{text.previewText}</p>
        <pre className="whitespace-pre-wrap rounded-m bg-surface-2 p-4 font-body text-body">{preview}</pre>
        <div aria-live="polite">{failure ? <p role="alert" className="text-small text-danger-text">{failure}</p> : null}</div>
        <div className="flex flex-wrap gap-3">
          <Button variant="whatsapp" onClick={confirm} disabled={step === "sending"}>
            {step === "sending" ? text.sending : text.confirm}
          </Button>
          <Button variant="outline" onClick={() => setStep("form")} disabled={step === "sending"}>
            {text.edit}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        goToPreview();
      }}
      className="flex flex-col gap-4"
    >
      <TextField label={text.nameLabel} name="name" value={name} onChange={(event) => setName(event.currentTarget.value)} required autoComplete="name" maxLength={CONTACT_LIMITS.nameMax} error={errors.name} />
      <SelectField label={text.subjectLabel} name="subject" value={subject} onChange={(event) => setSubject(event.currentTarget.value)} required options={options.map((value) => ({ value, label: value }))} error={errors.subject} />
      {subject === otherLabel ? (
        <TextField label={text.otherSubjectLabel} name="otherSubject" value={otherSubject} onChange={(event) => setOtherSubject(event.currentTarget.value)} required maxLength={CONTACT_LIMITS.subjectMax} error={errors.otherSubject} />
      ) : null}
      <TextAreaField
        label={text.messageLabel}
        name="message"
        value={message}
        onChange={(event) => setMessage(event.currentTarget.value)}
        required
        rows={6}
        maxLength={CONTACT_LIMITS.messageMax}
        hint={text.counter.replace("{count}", String(message.length)).replace("{max}", String(CONTACT_LIMITS.messageMax))}
      />
      {errors.message ? <p role="alert" className="-mt-3 text-small text-danger-text">{errors.message}</p> : null}
      {/* Trap for robots: invisible and unreachable for people. */}
      <div aria-hidden="true" className="absolute -left-96 size-px overflow-hidden">
        <label>
          Website
          <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {notice ? <p className="text-small text-muted">{notice}</p> : null}
      <Button type="submit" variant="whatsapp" className="self-start">
        {buttonLabel}
      </Button>
    </form>
  );
}
