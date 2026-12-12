"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { keepSessionAliveAction } from "../in/next/auth-actions";

const WARNING_BEFORE_MS = 2 * 60_000;

// Warns 2 minutes before the server-side inactivity timeout (docs/back-office/01 §3).
export function SessionTimeoutWarning({ idleTimeoutMinutes }: { idleTimeoutMinutes: number }) {
  const text = getMessages().admin.shell;
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [lastActivity, setLastActivity] = useState(() => Date.now());
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => setLastActivity(Date.now()), [pathname]);

  useEffect(() => {
    const timeoutMs = idleTimeoutMinutes * 60_000;
    const elapsed = Date.now() - lastActivity;
    const warn = window.setTimeout(() => setVisible(true), Math.max(0, timeoutMs - WARNING_BEFORE_MS - elapsed));
    const expire = window.setTimeout(() => {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.assign(`/admin/connexion?expire=1&next=${next}`);
    }, Math.max(0, timeoutMs - elapsed));
    return () => {
      window.clearTimeout(warn);
      window.clearTimeout(expire);
    };
  }, [idleTimeoutMinutes, lastActivity]);

  useEffect(() => {
    if (visible) dialogRef.current?.querySelector("button")?.focus();
  }, [visible]);

  const stayConnected = useCallback(async () => {
    const alive = await keepSessionAliveAction();
    if (!alive) {
      window.location.assign("/admin/connexion?expire=1");
      return;
    }
    setVisible(false);
    setLastActivity(Date.now());
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ltdd-noir/70 px-4">
      <div ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby="session-warning-title" aria-describedby="session-warning-text" className="w-full max-w-md rounded-m border border-border bg-surface p-6 shadow-3">
        <h2 id="session-warning-title" className="mb-2 font-heading text-h4 font-extrabold">
          {text.sessionWarningTitle}
        </h2>
        <p id="session-warning-text" className="mb-5 text-small text-muted">
          {text.sessionWarningText}
        </p>
        <Button onClick={stayConnected} className="w-full">
          {text.stayConnected}
        </Button>
      </div>
    </div>
  );
}
