"use client";

import { BULK_PAGE_ACTIONS } from "@/modules/content/application/page-admin";
import { getMessages } from "@/shared/i18n/messages";
import { BulkBar, type BulkActionOption } from "@/shared/ui/bulk-bar";
import { bulkPagesAction } from "../in/next/page-actions";

// Actions on the ticked pages (BO-03.2): publish, hide, delete.
export function PageBulkBar() {
  const bulk = getMessages().adminTools.pages.bulk;
  const actions: BulkActionOption[] = BULK_PAGE_ACTIONS.map((action) => ({
    id: action,
    label: bulk.actions[action],
    danger: action === "delete",
    confirmTitle: bulk.confirmTitle[action],
    confirmMessage: bulk.confirmMessage[action],
  }));
  return <BulkBar actions={actions} run={bulkPagesAction} />;
}
