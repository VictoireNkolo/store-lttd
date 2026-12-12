"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";

export function CopyUrlButton({ path }: { path: string }) {
  const text = getMessages().admin.media;
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setCopied(true);
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant="outline" onClick={() => void copy()} className="self-start">
        <Copy size={20} strokeWidth={2} aria-hidden="true" />
        {text.copyUrl}
      </Button>
      <p role="status" className="min-h-5 text-small text-muted">
        {copied ? text.copied : ""}
      </p>
    </div>
  );
}
