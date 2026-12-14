import { media, social } from "@/composition-root";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { SectionHeading } from "@/shared/ui/section-heading";
import { SocialLinks } from "./social-links";

type SlotContext = { section: { title: string; subtitle: string } };

// Section IX "Suivez-nous" of the home page (FO-02): the photos chosen in the admin and the links to the accounts.
// Without any photo and without any account with an address, the section is hidden (FO-02.1).
// Later, the latest Instagram posts will replace the gallery once the account is connected (decision D11).
export async function homeSocialSlot({ section }: SlotContext): Promise<((numeral: string | undefined) => React.ReactNode) | null> {
  const [accounts, settings] = await Promise.all([social.published.accounts(), social.published.shareSettings()]);
  const photos = settings.galleryIds.length > 0 ? await media.library.summaries(settings.galleryIds) : [];
  const ordered = settings.galleryIds.flatMap((id) => photos.find((photo) => photo.id === id) ?? []);
  if (accounts.length === 0 && ordered.length === 0) return null;

  const renderSection = (numeral: string | undefined) => (
    <section className="flex flex-col gap-5 py-7" aria-label={section.title}>
      <SectionHeading numeral={numeral} eyebrow={section.subtitle} title={section.title} />
      {ordered.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
          {ordered.map((photo) => (
            <li key={photo.id} className="ltdd-hover-focus relative aspect-square overflow-hidden rounded-s bg-surface-2">
              <MediaImage media={photo} sizes="(min-width: 1024px) 16vw, 50vw" />
            </li>
          ))}
        </ul>
      ) : null}
      <SocialLinks accounts={accounts} className="gap-2" />
    </section>
  );
  return renderSection;
}
