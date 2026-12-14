"use client";

import { Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";

const DONE_MS = 2500;

// Copies the ready-to-use text of a publication (BO-08.3). The confirmation is announced to screen readers.
export function CopyTextButton({ value }: { value: string }) {
  const text = getMessages().social.admin.publications;
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
    } catch {
      setDone(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => void copy()}>
        <Copy size={16} strokeWidth={2} aria-hidden="true" />
        {text.copy}
      </Button>
      <span role="status" className="text-small text-muted">
        {done ? text.copied : ""}
      </span>
    </span>
  );
}
