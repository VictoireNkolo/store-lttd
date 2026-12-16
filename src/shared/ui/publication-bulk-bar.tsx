"use client";

import { BULK_PUBLICATION_ACTIONS } from "@/shared/kernel/bulk";
import type { BulkOutcome } from "@/shared/http/bulk-outcome";
import { BulkBar, type BulkActionOption } from "./bulk-bar";

type PublicationBulkBarProps = {
  labels: {
    actions: Record<(typeof BULK_PUBLICATION_ACTIONS)[number], string>;
    confirmTitle: Record<(typeof BULK_PUBLICATION_ACTIONS)[number], string>;
    confirmMessage: Record<(typeof BULK_PUBLICATION_ACTIONS)[number], string>;
  };
  run: (action: string, ids: string[]) => Promise<BulkOutcome>;
};

// Publish, hide or delete the ticked rows (BO-03.2): the bar of the lists of partners, ambassadors and rewards.
export function PublicationBulkBar({ labels, run }: PublicationBulkBarProps) {
  const actions: BulkActionOption[] = BULK_PUBLICATION_ACTIONS.map((action) => ({
    id: action,
    label: labels.actions[action],
    danger: action === "delete",
    confirmTitle: labels.confirmTitle[action],
    confirmMessage: labels.confirmMessage[action],
  }));
  return <BulkBar actions={actions} run={run} />;
}
