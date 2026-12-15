"use client";

import { useEffect, useState } from "react";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { COUNT_UP_DURATION_MS, countUpValue } from "./count-up-value";

type CountUpProps = { value: number; kind?: "number" | "price" };

// A figure of the dashboard that counts up when it appears (docs/back-office/04 §2). The server renders the final
// value; the animation is skipped when the visitor asked for reduced motion. Screen readers get the final value only.
export function CountUp({ value, kind = "number" }: CountUpProps) {
  const [shown, setShown] = useState(value);
  // Hidden until the first frame, so that the server value never shows and then falls back to 0.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || value <= 0) {
      setShown(value);
      setVisible(true);
      return;
    }
    setShown(0);
    setVisible(true);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      setShown(countUpValue(value, now - start));
      if (now - start < COUNT_UP_DURATION_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const format = (amount: number) => (kind === "price" ? formatPrice(fcfa(amount)) : String(amount));
  return (
    <>
      <span aria-hidden="true" className={visible ? undefined : "opacity-0"}>
        {format(shown)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
