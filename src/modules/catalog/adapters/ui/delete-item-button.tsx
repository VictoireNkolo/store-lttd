"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { useSuccessToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { useCloseDrawerOnSuccess } from "@/shared/ui/edit-drawer";
import { FormMessage } from "@/shared/ui/form-message";
import type { TaxonomyEntity } from "../../application/taxonomy";
import { deleteTaxonomyItemAction, type TaxonomyResult } from "../in/next/taxonomy-actions";

export function DeleteItemButton({ entity, id, name }: { entity: TaxonomyEntity; id: string; name: string }) {
  const messages = getMessages().admin;
  const [state, formAction, pending] = useActionState<TaxonomyResult, FormData>(deleteTaxonomyItemAction, {});
  useSuccessToast(state);
  useCloseDrawerOnSuccess(state);
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="entity" value={entity} />
      <input type="hidden" name="id" value={id} />
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-m px-3 text-small text-danger-text hover:bg-surface-2"
      >
        <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
        {messages.taxonomy.delete}
      </button>
      <ConfirmDialog
        open={confirming}
        title={messages.taxonomy.delete}
        message={messages.taxonomy.confirmDelete.replace("{name}", name)}
        confirmLabel={messages.taxonomy.delete}
        cancelLabel={messages.common.cancel}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          formRef.current?.requestSubmit();
        }}
      />
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      </div>
    </form>
  );
}
