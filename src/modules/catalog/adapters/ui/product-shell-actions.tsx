import { Eye } from "lucide-react";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { DuplicateProductButton } from "./duplicate-product-button";

// Preview and duplication in the header of the product editor (BO-03.5, BO-03.6): the preview opens the storefront
// in a new tab with a signed link; the copy is created as a draft.
export function ProductShellActions({ productId, name, canManage }: { productId: string; name: string; canManage: boolean }) {
  const text = getMessages().adminShell.products.actions;
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`/admin/produits/${productId}/apercu`} target="_blank" rel="noopener" className={buttonClasses("outline", "sm")}>
        <Eye size={20} strokeWidth={2} aria-hidden="true" />
        {text.preview}
        <span className="sr-only"> ({text.previewLabel.replace("{name}", name)})</span>
      </a>
      {canManage ? <DuplicateProductButton productId={productId} name={name} variant="outline" /> : null}
    </div>
  );
}
