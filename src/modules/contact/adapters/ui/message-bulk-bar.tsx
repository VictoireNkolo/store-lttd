"use client";

import { BULK_MESSAGE_ACTIONS } from "@/modules/contact/application/contact-message-admin";
import { getMessages } from "@/shared/i18n/messages";
import { BulkBar, type BulkActionOption } from "@/shared/ui/bulk-bar";
import { bulkMessagesAction } from "../in/next/message-actions";

// Actions on the ticked messages (BO-03.2): mark as handled, archive.
export function MessageBulkBar() {
  const bulk = getMessages().adminTools.messages.bulk;
  const actions: BulkActionOption[] = BULK_MESSAGE_ACTIONS.map((action) => ({
    id: action,
    label: bulk.actions[action],
    confirmTitle: bulk.confirmTitle[action],
    confirmMessage: bulk.confirmMessage[action],
  }));
  return <BulkBar actions={actions} run={bulkMessagesAction} />;
}
