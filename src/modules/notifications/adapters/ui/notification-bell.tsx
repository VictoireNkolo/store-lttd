"use client";

import { Bell } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useSuccessToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import type { ActionState } from "@/shared/ui/action-form";
import { cn } from "@/shared/ui/cn";
import { markAllNotificationsReadAction, openNotificationAction } from "../in/next/notification-actions";

export type NotificationBellItem = { id: string; text: string; date: string; unread: boolean };

// Notification centre of the top bar (decision of 17 Dec 2026): counter, panel, open one (read) or mark all as read.
export function NotificationBell({ unread, items }: { unread: number; items: NotificationBellItem[] }) {
  const text = getMessages().adminShell.notifications;
  const [open, setOpen] = useState(false);
  const [state, markAll, pending] = useActionState<ActionState, FormData>(markAllNotificationsReadAction, {});
  useSuccessToast(state);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    titleRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      data-testid="notification-bell"
      // Tab out of the panel closes it, like a click outside. A blur towards nothing (Safari does not focus a clicked
      // button) is left to the pointer listener, or the click on a notification would be lost.
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (open && next !== null && !rootRef.current?.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="relative grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text"
        aria-label={unread > 0 ? text.buttonUnread.replace("{count}", String(unread)) : text.button}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={20} strokeWidth={2} aria-hidden="true" />
        {unread > 0 ? (
          <span aria-hidden="true" className="absolute right-1 top-1 min-w-5 rounded-pill bg-primary px-1 text-center font-heading text-caption font-bold text-on-primary" data-testid="notification-count">
            {unread}
          </span>
        ) : null}
      </button>
      {open ? (
      <div
        id={panelId}
        data-testid="notification-panel"
        className="fixed inset-x-2 top-16 z-40 flex max-h-96 flex-col rounded-m border border-border bg-surface shadow-3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
          <h2 ref={titleRef} tabIndex={-1} className="font-heading text-small font-bold uppercase tracking-widest outline-none">
            {text.title}
          </h2>
          {unread > 0 ? (
            <form action={markAll}>
              <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-m px-2 text-small font-semibold underline hover:bg-surface-2">
                {text.markAllRead}
              </button>
            </form>
          ) : null}
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-3 text-small text-muted">{text.empty}</p>
        ) : (
          <ul className="overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="border-b border-border last:border-b-0">
                <form action={openNotificationAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button type="submit" className={cn("flex min-h-11 w-full items-start gap-3 px-4 py-2 text-left text-small hover:bg-surface-2", item.unread ? "font-semibold text-text" : "text-muted")}>
                    <span aria-hidden="true" className={cn("mt-2 size-2 shrink-0 rounded-pill", item.unread ? "bg-primary" : "bg-transparent")} />
                    <span className="flex min-w-0 flex-col gap-1">
                      <span>
                        {item.text}
                        {item.unread ? <span className="sr-only"> ({text.unread})</span> : null}
                      </span>
                      <span className="text-caption font-normal text-muted">{item.date}</span>
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
      ) : null}
    </div>
  );
}
