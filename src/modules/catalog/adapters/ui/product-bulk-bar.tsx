"use client";

import { getMessages } from "@/shared/i18n/messages";
import { BulkBar, type BulkActionOption } from "@/shared/ui/bulk-bar";
import { BULK_ACTIONS, type BulkAction } from "../../application/product-bulk";
import { bulkProductsAction } from "../in/next/shell-actions";

// Actions on the ticked products (BO-03.2), through the common bar of the lists.
export function ProductBulkBar() {
  const bulk = getMessages().adminShell.products.bulk;
  const actions: BulkActionOption[] = BULK_ACTIONS.map((action) => ({
    id: action,
    label: bulk[action],
    danger: action === "delete",
    confirmTitle: bulk.confirmTitle[action],
    confirmMessage: bulk.confirmMessage[action],
  }));
  return <BulkBar actions={actions} run={(action, ids) => bulkProductsAction(action as BulkAction, ids)} />;
}
