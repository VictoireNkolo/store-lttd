import { Eye } from "lucide-react";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

type PreviewLinkProps = {
  // Admin route that checks the read right, then redirects to the signed preview link.
  href: string;
  // Name of the item, for screen readers.
  name: string;
  variant?: "outline" | "ghost";
};

// « Aperçu » button of an admin list or sheet: opens the signed storefront preview in a new tab (BO-03.5).
export function PreviewLink({ href, name, variant = "outline" }: PreviewLinkProps) {
  return (
    <a href={href} target="_blank" rel="noopener" className={buttonClasses(variant, "sm", "self-start")}>
      <Eye size={20} strokeWidth={2} aria-hidden="true" />
      {getMessages().admin.common.preview}
      <span className="sr-only"> : {name}</span>
    </a>
  );
}
