"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import type { TrashKind } from "../../ports/catalog-trash";
import { restoreTrashedItemAction } from "../in/next/shell-actions";

// Brings an item back from the trash. When something it depends on is still in the trash, the reason stays under the
// button (not in a toast that disappears): the person must act on it.
export function RestoreButton({ kind, id, name }: { kind: TrashKind; id: string; name: string }) {
  const text = getMessages().adminShell.trash;
  const router = useRouter();
  const { notify } = useToast();
  const [blocked, setBlocked] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        aria-label={text.restoreLabel.replace("{name}", name)}
        onClick={() =>
          startTransition(async () => {
            const result = await restoreTrashedItemAction(kind, id, name);
            setBlocked(result.error ?? null);
            if (result.ok) {
              notify(result.ok, "success");
              router.refresh();
            }
          })
        }
      >
        <RotateCcw size={20} strokeWidth={2} aria-hidden="true" />
        {text.restore}
      </Button>
      {blocked ? (
        <p role="alert" className="max-w-prose rounded-m border-l-4 border-danger bg-surface-2 px-3 py-2 text-small text-danger-text">
          {blocked}
        </p>
      ) : null}
    </div>
  );
}
