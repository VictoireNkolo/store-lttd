"use client";

import { Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { duplicateProductAction } from "../in/next/shell-actions";

// Creates a draft copy of the product and opens it (BO-03.6). Button of the list and of the editor header.
export function DuplicateProductButton({ productId, name, variant = "ghost", iconOnly = false, describedBy }: { productId: string; name: string; variant?: "ghost" | "outline"; iconOnly?: boolean; describedBy?: string }) {
  const text = getMessages().adminShell.products.actions;
  const router = useRouter();
  const { notify } = useToast();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={describedBy ? text.duplicate : text.duplicateLabel.replace("{name}", name)}
      aria-describedby={describedBy}
      className={buttonClasses(variant, "sm", iconOnly ? "size-11 p-0" : undefined)}
      onClick={() =>
        startTransition(async () => {
          const result = await duplicateProductAction(productId);
          if (result.error) notify(result.error, "error");
          if (result.ok && result.productId) {
            notify(result.ok, "success");
            router.push(`/admin/produits/${result.productId}`);
          }
        })
      }
    >
      <Copy size={20} strokeWidth={2} aria-hidden="true" />
      <span className={iconOnly ? "sr-only" : undefined}>{text.duplicate}</span>
    </button>
  );
}
