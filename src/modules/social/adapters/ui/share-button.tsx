"use client";

import { Check, Copy, MessageCircle, Send, Share2, Smartphone } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import { buildShare, type ShareChannel, type ShareLink, type ShareSubject } from "../../application/share";
import { NetworkIcon } from "./network-icon";
import { useShareSettings } from "./share-provider";

export type { ShareSubject };

type ShareButtonProps = {
  subject: ShareSubject;
  // Text next to the icon (pages); a card shows the icon only.
  showLabel?: boolean;
  className?: string;
};

const SHARE_EVENTS_URL = "/api/partages";
const TOAST_MS = 2500;
const POPUP_FEATURES = "noopener,noreferrer,width=640,height=560";

function ChannelIcon({ channel }: { channel: ShareChannel }) {
  if (channel === "whatsapp") return <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />;
  if (channel === "facebook") return <NetworkIcon network="facebook" size={20} />;
  if (channel === "x") return <NetworkIcon network="x" size={20} />;
  if (channel === "telegram") return <Send size={20} strokeWidth={2} aria-hidden="true" />;
  if (channel === "copy") return <Copy size={20} strokeWidth={2} aria-hidden="true" />;
  return <Smartphone size={20} strokeWidth={2} aria-hidden="true" />;
}

// The click is counted without personal data (FO-08 §3); a failure never blocks the sharing.
function countShare(subject: ShareSubject, channel: ShareChannel): void {
  void fetch(SHARE_EVENTS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: subject.contentType, id: subject.contentId, channel }),
    keepalive: true,
  }).catch(() => undefined);
}

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.className = "fixed opacity-0";
    document.body.appendChild(field);
    field.select();
    const done = document.execCommand("copy");
    field.remove();
    return done;
  }
}

// Share button (FO-08 §1): the native sheet when the phone offers it, otherwise a menu of the channels enabled in
// the admin, in their order. Never placed in the order tunnel (FO-08.5, personal data).
export function ShareButton({ subject, showLabel = false, className }: ShareButtonProps) {
  const text = getMessages().social.storefront.share;
  const share = useShareSettings();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Known after the first render only, so that the server and the browser draw the same markup.
  const [nativeSheet, setNativeSheet] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close(true);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, close]);

  useEffect(() => {
    setNativeSheet(typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!share || share.settings.channels.length === 0) return null;
  const view = buildShare(share.settings, subject, { origin: share.origin, insteadOf: text.insteadOf });
  const native = view.channels.find((channel) => channel.channel === "native");
  const canShareNatively = nativeSheet && native !== undefined;
  // A phone with the native sheet gets it directly; the menu lists the other channels.
  const menuChannels = view.channels.filter((channel) => channel.channel !== "native");
  if (!canShareNatively && menuChannels.length === 0) return null;

  async function shareNatively(link: ShareLink) {
    countShare(subject, "native");
    try {
      await navigator.share({ title: view.title, text: link.text, url: link.url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setOpen(true);
    }
  }

  function onTrigger(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (canShareNatively && native) void shareNatively(native);
    else setOpen((current) => !current);
  }

  async function choose(link: ShareLink) {
    countShare(subject, link.channel);
    if (link.channel === "copy") {
      setNotice((await copyToClipboard(link.url)) ? text.copied : text.copyFailed);
    } else if (link.href) {
      window.open(link.href, "_blank", POPUP_FEATURES);
    }
    close(link.channel === "copy");
  }

  const label = text.label.replace("{name}", subject.name);
  return (
    <div ref={wrapper} className={cn("relative", className)} onClick={(event) => event.stopPropagation()}>
      <button
        ref={trigger}
        type="button"
        onClick={onTrigger}
        aria-label={label}
        aria-expanded={canShareNatively ? undefined : open}
        aria-controls={canShareNatively || !open ? undefined : menuId}
        aria-haspopup={canShareNatively ? undefined : "true"}
        data-share-button=""
        className={cn(
          "bg-surface/90 inline-flex min-h-11 items-center justify-center gap-2 rounded-pill border border-border font-heading text-caption font-bold uppercase tracking-wider text-text hover:bg-surface-2",
          showLabel ? "px-4" : "min-w-11",
        )}
      >
        <Share2 size={18} strokeWidth={2} aria-hidden="true" />
        {showLabel ? <span>{text.labelShort}</span> : null}
      </button>
      {open ? (
        <ul id={menuId} aria-label={text.menuLabel} className="absolute right-0 top-full z-30 mt-1 flex w-56 flex-col rounded-m border border-border bg-surface p-1">
          {menuChannels.map((channel) => (
            <li key={channel.channel}>
              <button
                type="button"
                onClick={() => void choose(channel)}
                data-share-channel={channel.channel}
                className="flex min-h-11 w-full items-center gap-3 rounded-s px-3 text-left text-small hover:bg-surface-2"
              >
                <ChannelIcon channel={channel.channel} />
                {text.channels[channel.channel]}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p role="status" aria-live="polite" className={notice ? "absolute right-0 top-full z-30 mt-1 flex min-h-11 w-56 items-center gap-2 rounded-m border border-border bg-surface px-3 text-small" : "sr-only"}>
        {notice ? <Check size={18} strokeWidth={2} aria-hidden="true" /> : null}
        {notice}
      </p>
    </div>
  );
}
