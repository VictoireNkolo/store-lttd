"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import type { AnnouncementView } from "../../../application/storefront-content";

const ROTATE_MS = 6000;

const COLORS: Record<AnnouncementView["color"], string> = {
  standard: "bg-surface text-text",
  red: "bg-danger text-on-danger",
  yellow: "bg-primary text-on-primary",
  green: "bg-success text-on-success",
};

// A15 · up to three messages (CDC 4.1) that take turns, from the admin. Hidden when there is none.
export function AnnouncementBar({ messages }: { messages: AnnouncementView[] }) {
  const text = getMessages().shell.announcement;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = messages.length;

  const step = useCallback((delta: number) => setIndex((value) => (value + delta + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => step(1), ROTATE_MS);
    const onVisibility = () => document.hidden && clearInterval(timer);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [count, paused, step]);

  if (count === 0) return null;
  const current = messages[index % count] as AnnouncementView;
  const content = current.link ? (
    current.external ? (
      <a href={current.link} target="_blank" rel="noopener noreferrer" className="underline">
        {current.text}
        <span className="sr-only"> {text.newTab}</span>
      </a>
    ) : (
      <Link href={current.link} className="underline">
        {current.text}
      </Link>
    )
  ) : (
    current.text
  );

  return (
    <div role="region" aria-label={text.label} className={cn("text-small", COLORS[current.color])} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="mx-auto flex min-h-11 w-full max-w-container items-center justify-between gap-2 px-4 md:px-5">
        {count > 1 ? (
          <button type="button" onClick={() => step(-1)} aria-label={text.previous} className="grid size-11 shrink-0 place-items-center">
            <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : (
          <span className="size-11 shrink-0" aria-hidden="true" />
        )}
        <p key={current.id} className="announce-msg text-center font-semibold" aria-live={paused ? "polite" : "off"}>
          {content}
        </p>
        {count > 1 ? (
          <button type="button" onClick={() => step(1)} aria-label={text.next} className="grid size-11 shrink-0 place-items-center">
            <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : (
          <span className="size-11 shrink-0" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
