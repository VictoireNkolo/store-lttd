"use client";

import { useEffect, useRef } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { getMessages } from "@/shared/i18n/messages";

export const INTRO_COOKIE = "ltdd-intro";
const HARD_STOP_MS = 4000;

// A1 · logo introduction: black screen, the logo comes into focus, then everything fades. It never blocks the
// visitor: a click or a key skips it, the stylesheet removes it by itself after about 2.2 s (even if this script
// never runs), a hard stop ends it at 4 s, and it does not exist for `prefers-reduced-motion`.
// The "once per session" frequency is decided by the server from the cookie set here.
export function IntroOverlay({ logo }: { logo: MediaView | null }) {
  const text = getMessages().homePage.intro;
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.cookie = `${INTRO_COOKIE}=1; path=/; samesite=lax`;
    const skip = () => overlay.current?.classList.add("is-skipped");
    const timer = setTimeout(skip, HARD_STOP_MS);
    document.addEventListener("keydown", skip, { once: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", skip);
    };
  }, []);

  return (
    <div
      ref={overlay}
      data-testid="intro-overlay"
      className="intro-overlay fixed inset-0 z-50 grid cursor-pointer place-items-center bg-ltdd-noir"
      onClick={(event) => event.currentTarget.classList.add("is-skipped")}
      role="presentation"
    >
      <div className="intro-logo relative h-32 w-64">{logo ? <MediaImage media={logo} sizes="256px" fit="contain" priority /> : null}</div>
      <span className="sr-only">{text.skip}</span>
    </div>
  );
}
