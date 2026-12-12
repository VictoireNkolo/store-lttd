"use client";

import { ArrowUp, MessageCircle, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useTheme } from "@/shared/contexts/theme-context";
import { getMessages } from "@/shared/i18n/messages";

const SHOW_BACK_TO_TOP_AFTER = 600;

// Floating elements (FO-01 §4): theme toggle on the left, back to top and WhatsApp on the right.
export function FloatingActions({ whatsappHref }: { whatsappHref: string | null }) {
  const text = getMessages().shell.floating;
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SHOW_BACK_TO_TOP_AFTER);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function backToTop() {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  const round = "grid size-12 place-items-center rounded-pill border border-border shadow-2";
  return (
    <>
      <button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? text.themeToLight : text.themeToDark} className={`${round} fixed left-3 top-1/2 z-30 -translate-y-1/2 bg-surface text-text`}>
        {theme === "dark" ? <Sun size={20} strokeWidth={2} aria-hidden="true" /> : <Moon size={20} strokeWidth={2} aria-hidden="true" />}
      </button>
      <div className="fixed bottom-4 right-4 z-30 flex flex-col items-center gap-2">
        {scrolled ? (
          <button type="button" onClick={backToTop} aria-label={text.backToTop} className={`${round} bg-surface text-text`}>
            <ArrowUp size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
        {whatsappHref ? (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label={text.whatsapp} className={`${round} border-transparent bg-whatsapp text-on-success`}>
            <MessageCircle size={24} strokeWidth={2} aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </>
  );
}
