"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";

const SECOND = 1_000;

function parts(remainingMs: number) {
  const total = Math.max(0, Math.floor(remainingMs / SECOND));
  return { days: Math.floor(total / 86_400), hours: Math.floor((total % 86_400) / 3_600), minutes: Math.floor((total % 3_600) / 60), seconds: total % 60 };
}

// Campaign countdown (docs/front-office/05): computed from the server time, not the phone clock.
export function Countdown({ endsAt, serverNow, storeHref = "/store" }: { endsAt: string; serverNow: string; storeHref?: string }) {
  const text = getMessages().commerce.sales;
  const end = new Date(endsAt).getTime();
  const [remaining, setRemaining] = useState(() => end - new Date(serverNow).getTime());

  useEffect(() => {
    const offset = new Date(serverNow).getTime() - Date.now();
    const tick = () => setRemaining(end - (Date.now() + offset));
    tick();
    const timer = window.setInterval(tick, SECOND);
    return () => window.clearInterval(timer);
  }, [end, serverNow]);

  if (remaining <= 0) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-3 font-heading font-bold">
        {text.ended}
        <Link href={storeHref} className="min-h-11 content-center underline">
          {text.backToStore}
        </Link>
      </p>
    );
  }

  const value = parts(remaining);
  const units = [
    [value.days, text.days],
    [value.hours, text.hours],
    [value.minutes, text.minutes],
    [value.seconds, text.seconds],
  ] as const;

  return (
    <div className="flex flex-col gap-2">
      <p className="font-heading text-caption font-bold uppercase text-muted">{text.endsIn}</p>
      <ol className="grid w-full max-w-sm grid-cols-4 gap-2" aria-label={text.endsIn} data-testid="countdown">
        {units.map(([amount, label]) => (
          <li key={label} className="flex min-w-0 flex-col items-center rounded-s border border-border bg-surface px-1 py-2">
            <span className="font-heading text-h3 font-black tabular-nums">{String(amount).padStart(2, "0")}</span>
            <span className="text-caption text-muted">{label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
