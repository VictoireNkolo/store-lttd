"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { deleteCategoryAction, type TaxonomyResult } from "../in/next/taxonomy-actions";
import { DeleteItemButton } from "./delete-item-button";

type DeleteCategoryButtonProps = {
  id: string;
  name: string;
  productCount: number;
  // Live categories of the same type that can receive the products (never the category itself or its children).
  targets: { id: string; name: string }[];
};

// Deleting a category that has products offers to move them first, or to hide the category instead (BO-05 §2).
export function DeleteCategoryButton({ id, name, productCount, targets }: DeleteCategoryButtonProps) {
  const messages = getMessages().admin;
  const text = messages.taxonomy.reassign;
  const [state, formAction, pending] = useActionState<TaxonomyResult, FormData>(deleteCategoryAction, {});
  const [target, setTarget] = useState("");
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  if (productCount === 0) return <DeleteItemButton entity="category" id={id} name={name} />;
  const count = String(productCount);
  if (targets.length === 0) return <p className="text-small text-muted">{text.noTarget.replace("{count}", count)}</p>;
  const targetName = targets.find((candidate) => candidate.id === target)?.name ?? "";

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3 rounded-m border border-border p-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-small text-muted">{text.intro.replace("{count}", count)}</p>
      <SelectField
        label={text.target}
        name="reassignTo"
        value={target}
        onChange={(event) => setTarget(event.currentTarget.value)}
        placeholder={text.choose}
        options={targets.map((candidate) => ({ value: candidate.id, label: candidate.name }))}
        required
      />
      <button
        type="button"
        disabled={pending || target === ""}
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-m px-3 text-small text-danger-text hover:bg-surface-2 disabled:opacity-50"
      >
        <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
        {text.submit}
      </button>
      <ConfirmDialog
        open={confirming}
        title={messages.taxonomy.delete}
        message={text.confirm.replaceAll("{name}", name).replace("{count}", count).replace("{target}", targetName)}
        confirmLabel={text.submit}
        cancelLabel={messages.common.cancel}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          formRef.current?.requestSubmit();
        }}
      />
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
    </form>
  );
}
