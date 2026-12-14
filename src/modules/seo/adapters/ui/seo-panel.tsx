import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { TextField } from "@/shared/ui/text-field";
import type { StoredRedirect } from "../../ports/redirect-repository";
import { addRedirectAction, deleteRedirectAction } from "../in/next/seo-actions";
import { SeoSettingsForm } from "./seo-settings-form";

type SeoPanelProps = {
  settings: { defaultTitle: string; titleTemplate: string; defaultDescription: string; allowIndexing: boolean };
  image: MediaSummary | null;
  redirects: StoredRedirect[];
  canManage: boolean;
  canDeleteRedirects: boolean;
};

const DATE_FORMAT = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Africa/Douala" });

// The "Référencement" tab of the settings: defaults, links to the generated files, then the redirections (BO-07 §6).
export function SeoPanel({ settings, image, redirects, canManage, canDeleteRedirects }: SeoPanelProps) {
  const text = getMessages().seo.admin;
  const links = [
    { href: "/sitemap.xml", label: text.links.sitemap },
    { href: "/robots.txt", label: text.links.robots },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4" aria-labelledby="seo-defaults">
        <header className="max-w-prose">
          <h2 id="seo-defaults" className="font-heading text-h3 font-bold uppercase">
            {text.title}
          </h2>
          <p className="mt-1 text-small text-muted">{text.intro}</p>
        </header>
        <SeoSettingsForm values={settings} image={image} canManage={canManage} />
        <ul className="flex flex-wrap gap-4 text-small">
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {link.label}
                <span className="sr-only"> {text.links.newTab}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="seo-redirects">
        <header className="max-w-prose">
          <h2 id="seo-redirects" className="font-heading text-h3 font-bold uppercase">
            {text.redirects.title}
          </h2>
          <p className="mt-1 text-small text-muted">{text.redirects.intro}</p>
        </header>

        {canManage ? (
          <ActionForm action={addRedirectAction} submitLabel={text.redirects.add} resetOnSuccess>
            <TextField label={text.redirects.from} name="fromPath" required maxLength={300} placeholder="/boutique" hint={text.redirects.fromHint} />
            <TextField label={text.redirects.to} name="toPath" required maxLength={300} placeholder="/store" hint={text.redirects.toHint} />
          </ActionForm>
        ) : null}

        {redirects.length === 0 ? (
          <p className="text-small">{text.redirects.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-small">
              <thead className="text-caption uppercase text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3">{text.redirects.from}</th>
                  <th scope="col" className="py-2 pr-3">{text.redirects.to}</th>
                  <th scope="col" className="py-2 pr-3">{text.redirects.origin}</th>
                  <th scope="col" className="py-2 pr-3">{text.redirects.createdAt}</th>
                  {canDeleteRedirects ? <th scope="col" className="py-2">{text.redirects.actions}</th> : null}
                </tr>
              </thead>
              <tbody>
                {redirects.map((redirect) => (
                  <tr key={redirect.id} className="border-t border-border align-top">
                    <td className="break-all py-2 pr-3 font-mono">{redirect.fromPath}</td>
                    <td className="break-all py-2 pr-3 font-mono">{redirect.toPath}</td>
                    <td className="py-2 pr-3">{text.redirects.origins[redirect.origin]}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{DATE_FORMAT.format(redirect.createdAt)}</td>
                    {canDeleteRedirects ? (
                      <td className="py-2">
                        <ActionButton
                          action={deleteRedirectAction}
                          label={text.redirects.delete}
                          ariaLabel={text.redirects.deleteFor.replace("{path}", redirect.fromPath)}
                          fields={{ id: redirect.id }}
                          confirm={{ title: text.redirects.deleteConfirm.title, message: text.redirects.deleteConfirm.message, confirmLabel: text.redirects.deleteConfirm.confirm }}
                        />
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canManage && !canDeleteRedirects ? <p className="text-small text-muted">{text.redirects.superAdminOnly}</p> : null}
      </section>
    </div>
  );
}
