import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaSummary } from "@/modules/media/ports/media-summary";

type PageHeaderProps = {
  // caption above the title.
  eyebrow?: string;
  title: string;
  lead?: string;
  banner?: MediaSummary | null;
};

// Header of every content page (docs/front-office/07): caption, Anton title, introduction, optional banner.
export function PageHeader({ eyebrow, title, lead, banner }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 py-7">
      {banner ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-m">
          <MediaImage media={banner} sizes="(min-width: 1440px) 1360px, 100vw" priority />
        </div>
      ) : null}
      {eyebrow ? <p className="font-heading text-caption font-bold uppercase tracking-widest text-primary">{eyebrow}</p> : null}
      <h1 className="font-display text-h1 uppercase leading-tight">{title}</h1>
      {lead ? <p className="max-w-prose text-body-l text-muted">{lead}</p> : null}
    </header>
  );
}
