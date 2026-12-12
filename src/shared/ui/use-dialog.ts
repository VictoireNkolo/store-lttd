"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Dialogs that are open, the last one on top: Escape closes only that one, and the page scroll is locked
// until the last one closes.
const openDialogs: symbol[] = [];

type DialogOptions = {
  initialFocus?: RefObject<HTMLElement | null>;
  // Lets a dialog that is only displayed part of the time (a drawer that stays mounted) switch the behaviour off.
  active?: boolean;
};

// Keyboard and focus behaviour of a modal dialog (WCAG 2.1 AA): Escape closes, Tab stays inside, the page behind
// does not scroll, and the focus starts in the dialog.
export function useDialog(container: RefObject<HTMLElement | null>, onClose: () => void, { initialFocus, active = true }: DialogOptions = {}): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const element = container.current;
    if (!active || !element) return;
    const token = Symbol("dialog");
    openDialogs.push(token);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = () => [...element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((candidate) => candidate.offsetParent !== null || candidate === document.activeElement);
    (initialFocus?.current ?? focusables()[0] ?? element).focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== token) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey && (document.activeElement === first || !element.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !element.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      openDialogs.splice(openDialogs.indexOf(token), 1);
      if (openDialogs.length === 0) document.body.style.overflow = previousOverflow;
    };
  }, [active, container, initialFocus]);
}
