"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/button";

export function CopyTextButton({ value, label, copiedLabel }: { value: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        }}
      >
        <Copy size={20} strokeWidth={2} aria-hidden="true" />
        {label}
      </Button>
      <span aria-live="polite" className="text-caption text-success">
        {copied ? copiedLabel : ""}
      </span>
    </div>
  );
}
