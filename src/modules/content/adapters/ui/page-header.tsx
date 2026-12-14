import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { ContentShareButton, type ContentShareTarget } from "@/modules/social/adapters/ui/content-share-button";

type PageHeaderProps = {
  // caption above the title.
  eyebrow?: string;
  title: string;
  lead?: string;
  banner?: MediaSummary | null;
  // Where the share button points (FO-08 §1); none: no button.
  share?: ContentShareTarget;
};

// Header of every content page (docs/front-office/07): caption, Anton title, introduction, optional banner.
export function PageHeader({ eyebrow, title, lead, banner, share }: PageHeaderProps) {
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
      {share ? <ContentShareButton name={title} target={share} className="self-start" /> : null}
    </header>
  );
}
