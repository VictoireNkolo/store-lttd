import { Share2 } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { publishOnSocialHref, type PublishableContent } from "../../application/publish-link";

// "Publier sur les réseaux" of the product, campaign and page sheets (BO-08 §3): opens the creation of a publication
// prefilled with the name, the link and the visual. A secondary action (outline), never a second yellow button.
// The caller shows it only to the roles that manage publications.
export function PublishOnSocialLink({ type, id }: { type: PublishableContent; id: string }) {
  const text = getMessages().social.admin.publications;
  return (
    <Link href={publishOnSocialHref(type, id)} className={buttonClasses("outline")}>
      <Share2 size={20} strokeWidth={2} aria-hidden="true" />
      {text.publishOnSocial}
    </Link>
  );
}
