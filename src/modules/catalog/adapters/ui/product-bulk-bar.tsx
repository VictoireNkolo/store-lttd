"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { useSelection } from "@/shared/ui/selection";
import type { BulkAction } from "../../application/product-bulk";
import { bulkProductsAction } from "../in/next/shell-actions";

const ACTIONS: BulkAction[] = ["publish", "hide", "archive", "delete"];

// Actions on the ticked products (BO-03.2): a confirmation that states the number of products, then the result as
// toasts (what was done, and which products were refused and why).
export function ProductBulkBar() {
  const text = getMessages().adminShell;
  const bulk = text.products.bulk;
  const { selected, clear } = useSelection();
  const { notify } = useToast();
  const [asked, setAsked] = useState<BulkAction | null>(null);
  const [pending, startTransition] = useTransition();

  if (selected.size === 0) return null;
  const count = String(selected.size);

  function run(action: BulkAction) {
    const ids = [...selected];
    setAsked(null);
    startTransition(async () => {
      const result = await bulkProductsAction(action, ids);
      if (result.ok) notify(result.ok, "success");
      if (result.error) notify(result.error, "error");
      if (result.ok && !result.error) clear();
    });
  }

  return (
    <div role="region" aria-label={text.list.bulkActions} className="sticky bottom-4 z-30 flex flex-wrap items-center gap-2 rounded-m border border-border bg-surface-2 p-3 shadow-2" data-testid="bulk-bar">
      <p className="mr-auto text-small font-semibold" aria-live="polite">
        {text.list.selectedCount.replace("{count}", count)}
      </p>
      {ACTIONS.map((action) => (
        <Button key={action} variant={action === "delete" ? "danger" : "outline"} size="sm" disabled={pending} onClick={() => setAsked(action)}>
          {bulk[action]}
        </Button>
      ))}
      <Button variant="ghost" size="sm" disabled={pending} onClick={clear}>
        {text.list.clearSelection}
      </Button>
      <ConfirmDialog
        open={asked !== null}
        title={asked ? bulk.confirmTitle[asked].replace("{count}", count) : ""}
        message={asked ? bulk.confirmMessage[asked] : ""}
        confirmLabel={asked ? bulk[asked] : ""}
        confirmVariant={asked === "delete" ? "danger" : "outline"}
        cancelLabel={getMessages().admin.common.cancel}
        onCancel={() => setAsked(null)}
        onConfirm={() => asked && run(asked)}
      />
    </div>
  );
}
