"use client";

import { useEffect, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { SHARE_CHANNELS, SHARE_CONTENT_TYPES, buildShare, type ShareChannel, type ShareContentType, type ShareSettings } from "../../../application/share";

// Live preview (BO-08 §2): reads the form next to it (same parent) and shows the text of every enabled channel for an example product.
export function SharePreview({ origin }: { origin: string }) {
  const text = getMessages().social;
  const example = text.admin.share.previewProduct;
  const root = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState<ShareSettings | null>(null);

  useEffect(() => {
    const form = root.current?.parentElement?.querySelector("form");
    if (!form) return;
    const read = () => {
      const data = new FormData(form);
      const enabled = SHARE_CHANNELS.filter((channel) => data.get(`channel_${channel}`) === "on")
        .map((channel, index) => ({ channel, position: Number(data.get(`position_${channel}`)) || index + 1 }))
        .sort((a, b) => a.position - b.position)
        .map((entry) => entry.channel as ShareChannel);
      const templates = Object.fromEntries(SHARE_CONTENT_TYPES.map((type) => [type, String(data.get(`template_${type}`) ?? "")])) as Record<ShareContentType, string>;
      setSettings({ channels: enabled, templates, hashtags: String(data.get("hashtags") ?? "").trim(), defaultImageId: null, galleryIds: [] });
    };
    read();
    form.addEventListener("input", read);
    return () => form.removeEventListener("input", read);
  }, []);

  const view = settings
    ? buildShare(settings, { contentType: "product", contentId: "example", name: example.name, brand: example.brand, referencePrice: example.reference, displayedPrice: example.displayed, path: "/store/produit/hoodie-les-horloges" }, { origin, insteadOf: text.storefront.share.insteadOf })
    : null;

  return (
    <div ref={root} className="flex flex-col gap-2" aria-live="polite">
      <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.admin.share.previewTitle}</p>
      <ul className="flex flex-col gap-2">
        {view?.channels.map((channel) => (
          <li key={channel.channel} data-preview-channel={channel.channel} className="rounded-m border border-border bg-surface-2 p-3 text-small">
            <span className="font-semibold">{text.admin.share.previewChannel.replace("{channel}", text.storefront.share.channels[channel.channel])}</span>
            <span className="block break-words text-muted">{channel.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
