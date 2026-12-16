"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import type { BulkOutcome } from "@/shared/http/bulk-outcome";
import { Button } from "./button";
import { ConfirmDialog } from "./confirm-dialog";
import { useSelection } from "./selection";

export type BulkActionOption = {
  id: string;
  label: string;
  danger?: boolean;
  // `{count}` is the number of ticked items.
  confirmTitle: string;
  confirmMessage: string;
};

type BulkBarProps = {
  actions: readonly BulkActionOption[];
  // Server action: checks the right and the rules of each item again.
  run: (action: string, ids: string[]) => Promise<BulkOutcome>;
};

// Actions on the ticked rows of a list (BO-03.2): a confirmation that states the number of items, then the result as
// toasts (what was done, and which items were refused and why).
export function BulkBar({ actions, run }: BulkBarProps) {
  const text = getMessages().adminShell.list;
  const { selected, clear } = useSelection();
  const { notify } = useToast();
  const [asked, setAsked] = useState<BulkActionOption | null>(null);
  const [pending, startTransition] = useTransition();

  if (selected.size === 0) return null;
  const count = String(selected.size);

  function execute(action: BulkActionOption) {
    const ids = [...selected];
    setAsked(null);
    startTransition(async () => {
      const result = await run(action.id, ids);
      if (result.ok) notify(result.ok, "success");
      if (result.error) notify(result.error, "error");
      if (result.ok && !result.error) clear();
    });
  }

  return (
    <div role="region" aria-label={text.bulkActions} className="sticky bottom-4 z-30 flex flex-wrap items-center gap-2 rounded-m border border-border bg-surface-2 p-3 shadow-2" data-testid="bulk-bar">
      <p className="mr-auto text-small font-semibold" aria-live="polite">
        {text.selectedCount.replace("{count}", count)}
      </p>
      {actions.map((action) => (
        <Button key={action.id} variant={action.danger ? "danger" : "outline"} size="sm" disabled={pending} onClick={() => setAsked(action)}>
          {action.label}
        </Button>
      ))}
      <Button variant="ghost" size="sm" disabled={pending} onClick={clear}>
        {text.clearSelection}
      </Button>
      <ConfirmDialog
        open={asked !== null}
        title={asked ? asked.confirmTitle.replace("{count}", count) : ""}
        message={asked?.confirmMessage ?? ""}
        confirmLabel={asked?.label ?? ""}
        confirmVariant={asked?.danger ? "danger" : "outline"}
        cancelLabel={getMessages().admin.common.cancel}
        onCancel={() => setAsked(null)}
        onConfirm={() => asked && execute(asked)}
      />
    </div>
  );
}
