import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { logoFallbackText, type PublicPartner } from "../../application/partner";

type PartnerCardProps = { partner: PublicPartner; logos: Record<string, MediaSummary> };

// Card of a partner (docs/front-office/07 §5): logo of the theme on a plate, else acronym or name; the link is optional.
export function PartnerCard({ partner, logos }: PartnerCardProps) {
  const text = getMessages().contentPages.storefront.partners;
  const dark = partner.logoDarkId ? logos[partner.logoDarkId] : undefined;
  const light = partner.logoLightId ? logos[partner.logoLightId] : undefined;
  // One logo is enough for both themes; with two, each theme gets its own.
  const forDark = dark ?? light;
  const forLight = light ?? dark;

  const logo = forDark ? (
    <span className="relative block h-24 w-full">
      {forDark === forLight ? (
        <MediaImage media={forDark} sizes="(min-width: 1024px) 20rem, 90vw" fit="contain" className="md:group-hover:scale-105 transition-transform duration-200" />
      ) : (
        <>
          <span className="only-dark-theme absolute inset-0 block">
            <MediaImage media={forDark} sizes="(min-width: 1024px) 20rem, 90vw" fit="contain" />
          </span>
          {forLight ? (
            <span className="only-light-theme absolute inset-0 block">
              <MediaImage media={forLight} sizes="(min-width: 1024px) 20rem, 90vw" fit="contain" />
            </span>
          ) : null}
        </>
      )}
    </span>
  ) : (
    <span className="grid h-24 w-full place-items-center font-heading text-h3 font-black uppercase">{logoFallbackText(partner)}</span>
  );

  const heading = (
    <>
      <span className="grid place-items-center rounded-m bg-surface-2 p-4">{logo}</span>
      <span className="font-heading text-body-l font-bold">{partner.name}</span>
    </>
  );

  return (
    <li id={partner.slug} className="group scroll-mt-8 flex flex-col gap-3 rounded-m border border-border bg-surface p-4 target:border-primary target:shadow-focus">
      {partner.link ? (
        <a
          href={partner.link}
          {...(partner.openInNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          aria-label={text.visit.replace("{name}", partner.name)}
          className="flex flex-col gap-3"
        >
          {heading}
        </a>
      ) : (
        <div className="flex flex-col gap-3">{heading}</div>
      )}
      <p className="text-caption font-bold uppercase tracking-widest text-primary">{partner.category.name}</p>
      {partner.role ? <p className="font-semibold">{partner.role}</p> : null}
      {partner.description ? <p className="text-small text-muted">{partner.description}</p> : null}
    </li>
  );
}
