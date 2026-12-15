"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { bulkProductsAction } from "../in/next/shell-actions";
import { DuplicateProductButton } from "./duplicate-product-button";

const ICON_BUTTON = "size-11 p-0";

// Actions of one row of the products list (BO-03 §2): edit, preview, duplicate, delete. Icon buttons with an
// accessible name that tells which product they act on.
// `nameId` is the id of the element that holds the product name: the buttons are named by their action and described
// by the product, so that a list of fifty rows does not read fifty times the same long names.
export function ProductRowActions({ productId, name, nameId, canManage }: { productId: string; name: string; nameId: string; canManage: boolean }) {
  const text = getMessages().adminShell;
  const actions = text.products.actions;
  const bulk = text.products.bulk;
  const { notify } = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Link href={`/admin/produits/${productId}`} className={buttonClasses("ghost", "sm", ICON_BUTTON)} aria-label={actions.edit} aria-describedby={nameId}>
        <Pencil size={20} strokeWidth={2} aria-hidden="true" />
      </Link>
      <a href={`/admin/produits/${productId}/apercu`} target="_blank" rel="noopener" className={buttonClasses("ghost", "sm", ICON_BUTTON)} aria-label={actions.preview} aria-describedby={nameId}>
        <Eye size={20} strokeWidth={2} aria-hidden="true" />
      </a>
      {canManage ? (
        <>
          <DuplicateProductButton productId={productId} name={name} iconOnly describedBy={nameId} />
          <button type="button" disabled={pending} onClick={() => setAsking(true)} className={buttonClasses("ghost", "sm", ICON_BUTTON)} aria-label={bulk.delete} aria-describedby={nameId}>
            <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <ConfirmDialog
            open={asking}
            title={bulk.confirmTitle.delete.replace("{count}", "1")}
            message={`${name}. ${bulk.confirmMessage.delete}`}
            confirmLabel={bulk.delete}
            cancelLabel={getMessages().admin.common.cancel}
            onCancel={() => setAsking(false)}
            onConfirm={() => {
              setAsking(false);
              startTransition(async () => {
                const result = await bulkProductsAction("delete", [productId]);
                if (result.ok) notify(result.ok, "success");
                if (result.error) notify(result.error, "error");
              });
            }}
          />
        </>
      ) : null}
    </div>
  );
}
