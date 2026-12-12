"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import { WaveText } from "@/shared/ui/wave-text";
import type { SliderSettings } from "../../../../application/home-content";
import type { SlideView } from "../../../../application/storefront-content";
import { goTo, INITIAL_SLIDER, nextIndex, settled, slideClasses, type SliderState } from "./slider-state";

type HeroSliderProps = {
  slides: SlideView[];
  settings: SliderSettings;
  // Brand motto from the settings, animated by the wave (A4).
  motto: string;
  eyebrow: string;
};

// Arrow of the "Découvrir le Store" button (A8): the shaft stretches towards the Store, from left to right.
function StoreArrow() {
  return (
    <svg className="cta-arrow" width="28" height="16" viewBox="0 0 28 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="cta-arrow-shaft" d="M2 8h20" />
      <path className="cta-arrow-head" d="M17 3l6 5-6 5" />
    </svg>
  );
}

// Full-screen hero (FO-02 §I, A3): slides one after the other with a slow blur to sharp transition, pause on
// hover or focus, and a pause button. The motto and the call to action come with the active slide.
export function HeroSlider({ slides, settings, motto, eyebrow }: HeroSliderProps) {
  const text = getMessages().homePage.slider;
  const [state, setState] = useState<SliderState>(INITIAL_SLIDER);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [hidden, setHidden] = useState(false);
  const transitionMs = Math.round(settings.transitionSeconds * 1000);
  const durationMs = Math.round(settings.durationSeconds * 1000);
  const count = slides.length;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      query.removeEventListener("change", onChange);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const show = useCallback(
    (index: number) => {
      setState((current) => goTo(current, index, count));
    },
    [count],
  );

  const running = settings.autoplay && !reduced && !userPaused && !hidden && !(settings.pauseOnHover && hovered) && count > 1;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => show(nextIndex(stateRef.current.active, count)), durationMs);
    return () => clearTimeout(timer);
  }, [running, state.active, durationMs, count, show]);

  useEffect(() => {
    if (state.previous === null) return;
    const timer = setTimeout(() => setState((current) => settled(current)), settings.type === "none" ? 0 : transitionMs);
    return () => clearTimeout(timer);
  }, [state, transitionMs, settings.type]);

  const active = slides[state.active] ?? slides[0];
  if (!active) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={text.label}
      className="full-bleed relative isolate flex min-h-svh items-center overflow-hidden bg-ltdd-noir text-ltdd-blanc"
      style={{ "--slide-transition": `${transitionMs}ms` } as React.CSSProperties}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {slides.map((slide, index) => (
          <div key={slide.id} className={cn("hero-slide absolute inset-0", slideClasses(index, state, settings.type))} data-active={index === state.active}>
            {slide.mobileImage ? (
              <div className="absolute inset-0 md:hidden">
                <MediaImage media={slide.mobileImage} sizes="100vw" priority={index === 0} />
              </div>
            ) : null}
            {slide.image ? (
              <div className={cn("absolute inset-0", slide.mobileImage ? "hidden md:block" : undefined)}>
                <MediaImage media={slide.image} sizes="100vw" priority={index === 0} />
              </div>
            ) : null}
          </div>
        ))}
        <div className="absolute inset-0 z-10 bg-gradient-to-t from-ltdd-noir via-transparent to-transparent lg:bg-gradient-to-r lg:from-ltdd-noir lg:via-ltdd-noir lg:via-30% lg:to-transparent lg:to-75%" />
      </div>

      <div className="mx-auto w-full max-w-container px-4 py-9 md:px-5">
        <div className="flex flex-col items-start gap-4 lg:max-w-2xl">
          {eyebrow ? <p className="font-heading text-caption font-bold uppercase tracking-widest">{eyebrow}</p> : null}
          <h1 className="font-display text-display-l uppercase leading-tight">
            <WaveText text={motto} />
          </h1>
          {active.text ? <p className="max-w-prose text-body-l">{active.text}</p> : null}
          {active.buttonLabel && active.link ? (
            <Link href={active.link} className="cta-call inline-flex min-h-11 items-center gap-3 rounded-m bg-primary px-5 py-2 font-heading text-small font-bold uppercase tracking-wider text-on-primary">
              {active.buttonLabel}
              <StoreArrow />
            </Link>
          ) : null}
        </div>
      </div>

      {count > 1 ? (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
          <ul className="flex items-center">
            {slides.map((slide, index) => (
              <li key={slide.id}>
                <button type="button" onClick={() => show(index)} aria-label={text.goTo.replace("{index}", String(index + 1))} aria-current={index === state.active} className="grid size-11 place-items-center">
                  <span className={cn("block size-3 rounded-pill border-2 border-ltdd-blanc", index === state.active ? "bg-ltdd-blanc" : "bg-transparent")} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setUserPaused((value) => !value)} aria-label={userPaused ? text.play : text.pause} aria-pressed={userPaused} className="grid size-11 place-items-center">
            {userPaused ? <Play size={20} strokeWidth={2} aria-hidden="true" /> : <Pause size={20} strokeWidth={2} aria-hidden="true" />}
          </button>
        </div>
      ) : null}
    </section>
  );
}
