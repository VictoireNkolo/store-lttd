import { Lock } from "lucide-react";
import Link from "next/link";

import { getMessages } from "@/shared/i18n/messages";
import { ChannelBlock } from "@/modules/social/adapters/ui/channel-block";
import { SocialLinks } from "@/modules/social/adapters/ui/social-links";
import type { PublicSocialAccount } from "@/modules/social/ports/published-social";
import { BrandLogo } from "@/shared/ui/brand-logo";
import { TricolorBand } from "@/shared/ui/tricolor-band";
import type { MenuNode } from "../../../application/navigation";
import type { ShellContent } from "../../../application/storefront-content";

type SiteFooterProps = {
  shell: Pick<ShellContent, "footerColumns" | "legalLinks" | "footer">;
  contact: { phone: string; whatsappDisplay: string; email: string; address: string; hours: string };
  motto: string;
  socialAccounts: PublicSocialAccount[];
};

function FooterLink({ node }: { node: MenuNode }) {
  const text = getMessages().shell.footer;
  const className = "inline-flex min-h-11 items-center text-small text-muted hover:text-text hover:underline";
  return node.external ? (
    <a href={node.href} target="_blank" rel="noopener noreferrer" className={className}>
      {node.label}
      <span className="sr-only"> {text.newTab}</span>
    </a>
  ) : (
    <Link href={node.href} prefetch={false} className={className}>
      {node.label}
    </Link>
  );
}

// Extended footer (FO-01 §3). Every text, link and number comes from the admin; an empty field is left out.
export function SiteFooter({ shell, contact, motto, socialAccounts }: SiteFooterProps) {
  const channel = socialAccounts.find((account) => account.network === "whatsappChannel");
  const networks = socialAccounts.filter((account) => account.network !== "whatsappChannel");
  const text = getMessages().shell.footer;
  const { footer } = shell;
  const phoneHref = contact.phone.replace(/[^\d+]/g, "");
  const details: { label: string; value: string; href?: string }[] = [
    { label: text.address, value: contact.address },
    { label: text.phone, value: contact.phone, href: phoneHref ? `tel:${phoneHref}` : undefined },
    { label: text.whatsapp, value: contact.whatsappDisplay },
    { label: text.email, value: contact.email, href: contact.email ? `mailto:${contact.email}` : undefined },
    { label: text.hours, value: contact.hours },
  ].filter((detail) => detail.value.trim() !== "");

  return (
    <footer className="relative isolate overflow-hidden border-t border-border bg-surface">
      <div className="mx-auto grid w-full max-w-container gap-6 px-4 py-7 md:px-5 lg:grid-cols-6">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <BrandLogo alt={text.logoAlt} className="w-36" />
          {footer.presentation ? <p className="max-w-prose text-small text-muted">{footer.presentation}</p> : null}
          {motto ? <p className="font-display text-h4 uppercase leading-tight">{motto}</p> : null}
          <SocialLinks accounts={networks} />
          {channel ? <ChannelBlock account={channel} /> : null}
        </div>

        {shell.footerColumns
          .filter((column) => column.links.length > 0)
          .map((column) => (
            <nav key={column.id} aria-label={text.columns[column.id]} className="flex flex-col">
              <h2 className="font-heading text-caption font-bold uppercase tracking-widest">{text.columns[column.id]}</h2>
              <ul className="flex flex-col">
                {column.links.map((node) => (
                  <li key={node.id}>
                    <FooterLink node={node} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}

        {details.length > 0 ? (
          <div className="flex flex-col">
            <h2 className="font-heading text-caption font-bold uppercase tracking-widest">{text.findUs}</h2>
            <dl className="flex flex-col gap-2 pt-2 text-small">
              {details.map((detail) => (
                <div key={detail.label}>
                  <dt className="sr-only">{detail.label}</dt>
                  <dd className="text-muted">
                    {detail.href ? (
                      <a href={detail.href} className="inline-flex min-h-11 items-center hover:text-text hover:underline">
                        {detail.value}
                      </a>
                    ) : (
                      detail.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-container flex-col gap-2 p-4 text-small text-muted md:px-5 lg:flex-row lg:items-center lg:justify-between">
          <p>{footer.copyright}</p>
          {shell.legalLinks.length > 0 ? (
            <nav aria-label={text.legalNavigation}>
              <ul className="flex flex-wrap gap-x-4">
                {shell.legalLinks.map((node) => (
                  <li key={node.id}>
                    <FooterLink node={node} />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          <p>{text.country}</p>
        </div>
        {footer.creditText ? (
          <div className="mx-auto flex w-full max-w-container items-center gap-2 px-4 pb-4 text-small text-muted md:px-5">
            {footer.creditUrl ? (
              <a href={footer.creditUrl} {...(footer.creditNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="inline-flex min-h-11 items-center hover:text-text hover:underline">
                {footer.creditText}
                {footer.creditNewTab ? <span className="sr-only"> {text.newTab}</span> : null}
              </a>
            ) : (
              <span>{footer.creditText}</span>
            )}
            {footer.showAdminAccess ? (
              <Link href="/admin" rel="nofollow" prefetch={false} title={text.adminAccess} aria-label={text.adminAccess} className="grid size-11 place-items-center opacity-55 hover:text-primary hover:opacity-100 focus-visible:opacity-100">
                <Lock size={13} strokeWidth={2} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : footer.showAdminAccess ? (
          <div className="mx-auto flex w-full max-w-container px-4 pb-4 md:px-5">
            <Link href="/admin" rel="nofollow" prefetch={false} title={text.adminAccess} aria-label={text.adminAccess} className="grid size-11 place-items-center opacity-55 hover:text-primary hover:opacity-100 focus-visible:opacity-100">
              <Lock size={13} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        ) : null}
      </div>
      <TricolorBand />
    </footer>
  );
}
