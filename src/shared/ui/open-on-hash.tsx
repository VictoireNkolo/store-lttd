"use client";

import { useEffect } from "react";

// Opens the `<details id="…">` that the address points at (`/ambassadeurs#slug`), on arrival and when the hash changes.
export function OpenOnHash() {
  useEffect(() => {
    function open() {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (target instanceof HTMLDetailsElement) {
        target.open = true;
        target.scrollIntoView({ block: "start" });
      }
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
