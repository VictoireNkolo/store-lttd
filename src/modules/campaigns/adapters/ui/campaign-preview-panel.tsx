import { TriangleAlert } from "lucide-react";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import type { CampaignPreview } from "../../application/campaign-admin";

const PREVIEW_ROWS = 12;
const price = (amount: number) => formatPrice(fcfa(amount));

// Control before activation (docs/back-office/06 §1): products concerned and overlaps with the winner.
export function CampaignPreviewPanel({ preview }: { preview: CampaignPreview }) {
  const text = getMessages().commerce.admin.campaigns;
  const shown = preview.lines.slice(0, PREVIEW_ROWS);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="flex flex-col gap-3 rounded-m border border-border bg-surface p-4 lg:col-span-2" aria-labelledby="campaign-preview">
        <h2 id="campaign-preview" className="font-heading text-small font-bold uppercase tracking-widest">
          {text.preview.title}
        </h2>
        <p className="text-small text-muted">{text.preview.text}</p>
        {shown.length === 0 ? (
          <p className="text-small">{text.preview.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-small">
              <thead className="text-caption uppercase text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3">{text.preview.product}</th>
                  <th scope="col" className="py-2 pr-3 text-right">{text.preview.referencePrice}</th>
                  <th scope="col" className="py-2 pr-3 text-right">{text.preview.discountedPrice}</th>
                  <th scope="col" className="py-2 text-right">{text.preview.saving}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((line) => (
                  <tr key={line.productId} className="border-t border-border">
                    <td className="py-2 pr-3">
                      {line.name} <span className="text-caption text-muted">{line.ref}</span>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{price(line.referencePrice)}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right font-bold tabular-nums">{price(line.discountedPrice)}</td>
                    <td className="whitespace-nowrap py-2 text-right tabular-nums">{price(line.saving)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.lines.length > shown.length ? <p className="pt-2 text-caption text-muted">{text.preview.more.replace("{count}", String(preview.lines.length - shown.length))}</p> : null}
          </div>
        )}
      </section>
      <section className="flex flex-col gap-3 rounded-m border border-border bg-surface p-4" aria-labelledby="campaign-overlaps">
        <h2 id="campaign-overlaps" className="font-heading text-small font-bold uppercase tracking-widest">
          {text.overlaps.title}
        </h2>
        {preview.overlaps.length === 0 ? (
          <p className="text-small text-muted">{text.overlaps.none}</p>
        ) : (
          <ul className="flex flex-col gap-3" role="alert">
            {preview.overlaps.map((overlap) => (
              <li key={overlap.campaignId} className="flex gap-2 text-small">
                <TriangleAlert size={20} strokeWidth={2} aria-hidden="true" className="text-warning shrink-0" />
                <span>
                  {text.overlaps.shared.replace("{count}", String(overlap.sharedProducts)).replace("{name}", overlap.name)}.{" "}
                  {text.overlaps[overlap.winner].replace("{name}", overlap.name)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
