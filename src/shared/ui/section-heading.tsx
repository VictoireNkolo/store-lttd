"use client";

import { useEffect, useRef, type ElementType } from "react";
import { cn } from "./cn";
import { WaveText } from "./wave-text";

type SectionHeadingProps = {
  // Roman numeral of the section, computed from the sections shown.
  numeral?: string;
  eyebrow?: string;
  title: string;
  as?: ElementType;
  className?: string;
};

const ZOOM_MS = 1100;

// A5 · the title zooms up to x2 and back when it enters the screen, then the wave (A4) starts. A title already
// passed by a fast scroll is shown at once. Which effects play is decided by the page wrapper (`data-anim`).
export function SectionHeading({ numeral, eyebrow, title, as: Heading = "h2", className }: SectionHeadingProps) {
  const titleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = titleRef.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    element.classList.add("zt-armed");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (!entry?.isIntersecting && entry && entry.boundingClientRect.top < 0) {
          element.classList.remove("zt-armed");
          observer.disconnect();
          return;
        }
        if (!entry?.isIntersecting) return;
        element.classList.add("zt-in");
        timer = setTimeout(() => element.classList.add("zt-waving"), ZOOM_MS);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const caption = [numeral, eyebrow].filter(Boolean).join(" · ");
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {caption ? <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{caption}</p> : null}
      <Heading className="font-display text-h1 uppercase leading-tight md:text-display-l">
        <span ref={titleRef} className="zt">
          <WaveText text={title} />
        </span>
      </Heading>
    </div>
  );
}
