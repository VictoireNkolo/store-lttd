import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pages, settings, social } from "@/composition-root";
import { SocialLinks } from "@/modules/social/adapters/ui/social-links";
import { loadImages, pageMetadata } from "@/modules/content/adapters/in/next/page-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { whatsAppUrl } from "@/modules/contact/application/contact-whatsapp";
import { ContactForm } from "@/modules/contact/adapters/ui/contact-form";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export async function generateMetadata(): Promise<Metadata> {
  const page = await pages.published.bySlug("contact");
  return page ? pageMetadata(page, "/contact") : {};
}

// Contact (docs/front-office/07 §6): every text, subject and delay comes from the administration.
export default async function ContactPage({ searchParams }: { searchParams: SearchParams }) {
  const page = await pages.published.bySlug("contact");
  if (!page) notFound();
  const raw = await searchParams;
  const text = getMessages().contentPages.storefront.contact;

  const [config, details, whatsapp, images, socialAccounts] = await Promise.all([
    pages.published.contactSettings(),
    settings.reader.get("contactDetails"),
    settings.reader.get("whatsapp"),
    loadImages([page.bannerId]),
    social.published.accounts(),
  ]);

  const source = first(raw.origine).toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 60) || (first(raw.objet) ? "link" : "contact");
  const presetSubject = first(raw.objet).trim().slice(0, 80);
  const directLink = whatsAppUrl(whatsapp.number, whatsapp.introduction || "Bonjour LTDD,");

  return (
    <div>
      <PageHeader eyebrow={text.eyebrow} title={page.title} lead={page.lead} banner={page.bannerId ? (images[page.bannerId] ?? null) : null} share={{ contentType: "page", contentId: "contact", path: "/contact" }} />
      <div className="grid gap-8 pb-8 md:grid-cols-2">
        <ContactForm
          subjects={config.subjects}
          presetSubject={presetSubject}
          source={source}
          buttonLabel={config.buttonLabel}
          notice={config.notice}
          redirectDelaySeconds={config.redirectDelaySeconds}
          fallbackPhone={details.phone}
        />
        <aside className="flex flex-col gap-4 self-start rounded-m border border-border bg-surface p-5">
          <h2 className="font-heading text-h4 font-extrabold">{config.boxTitle}</h2>
          <p className="text-small text-muted">{config.boxText}</p>
          <a href={directLink} target="_blank" rel="noopener noreferrer" className={buttonClasses("whatsapp", "md", "self-start")}>
            {text.whatsappBoxLink}
          </a>
        </aside>
      </div>
      <section aria-labelledby="contact-details" className="flex flex-col gap-3 pb-8">
        <h2 id="contact-details" className="font-heading text-h4 font-extrabold">
          {text.detailsTitle}
        </h2>
        <dl className="grid gap-4 text-small md:grid-cols-3">
          {details.phone ? (
            <div>
              <dt className="text-muted">{text.phone}</dt>
              <dd>
                <a href={`tel:${details.phone.replace(/\s/g, "")}`} className="underline underline-offset-2">
                  {details.phone}
                </a>
              </dd>
            </div>
          ) : null}
          {details.whatsappDisplay ? (
            <div>
              <dt className="text-muted">{text.whatsapp}</dt>
              <dd>{details.whatsappDisplay}</dd>
            </div>
          ) : null}
          {details.address ? (
            <div>
              <dt className="text-muted">{text.address}</dt>
              <dd>{details.address}</dd>
            </div>
          ) : null}
          {details.email ? (
            <div>
              <dt className="text-muted">{text.email}</dt>
              <dd>
                <a href={`mailto:${details.email}`} className="underline underline-offset-2">
                  {details.email}
                </a>
              </dd>
            </div>
          ) : null}
          {details.hours ? (
            <div>
              <dt className="text-muted">{text.hours}</dt>
              <dd>{details.hours}</dd>
            </div>
          ) : null}
          {config.showMap && details.mapUrl ? (
            <div>
              <dt className="text-muted">{text.map}</dt>
              <dd>
                <a href={details.mapUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {text.map}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
        <SocialLinks accounts={socialAccounts} />
      </section>
    </div>
  );
}
