"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { getMessages } from "@/shared/i18n/messages";

// No iframe at load time (docs/front-office/07 §1): the video is embedded only once the visitor asks for it.
function embedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^(www|m)\./, "");
    if (host === "youtube.com" && parsed.searchParams.get("v")) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(parsed.searchParams.get("v") ?? "")}?autoplay=1`;
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(parsed.pathname.slice(1))}?autoplay=1`;
    return null;
  } catch {
    return null;
  }
}

export function VideoFacade({ url, caption }: { url: string; caption: string }) {
  const text = getMessages().contentPages.storefront.video;
  const [playing, setPlaying] = useState(false);
  const embed = embedUrl(url);
  const title = caption || text.defaultTitle;

  if (playing && embed) {
    return <iframe src={embed} title={title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full rounded-m" />;
  }

  const play = (
    <>
      <span className="grid size-16 place-items-center rounded-pill bg-primary text-on-primary">
        <Play size={32} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="font-heading font-bold">{embed ? text.play : text.openExternal}</span>
    </>
  );
  const classes = "flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-m border border-border bg-surface-2";

  // TikTok and Facebook cannot be embedded safely without their scripts: the link opens in a new tab.
  return embed ? (
    <button type="button" onClick={() => setPlaying(true)} aria-label={`${text.play} : ${title}`} className={classes}>
      {play}
    </button>
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${text.openExternal} : ${title}`} className={classes}>
      {play}
    </a>
  );
}
