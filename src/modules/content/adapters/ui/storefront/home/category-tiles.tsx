import Link from "next/link";
import type { CategoryTileView } from "@/modules/catalog/ports/storefront-views";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { SectionHeading } from "@/shared/ui/section-heading";

type CategoryTilesProps = { numeral?: string; eyebrow: string; title: string; tiles: CategoryTileView[]; large?: boolean };

// Tiles of the home page (audiences, then shortcuts by type of item): image 4:5, hover A6, link to the Store.
export function CategoryTiles({ numeral, eyebrow, title, tiles, large }: CategoryTilesProps) {
  return (
    <section className="flex flex-col gap-5 py-7" aria-label={title}>
      <SectionHeading numeral={numeral} eyebrow={eyebrow} title={title} />
      <ul className={large ? "grid grid-cols-2 gap-4 lg:grid-cols-4" : "grid grid-cols-2 gap-4 md:grid-cols-4"}>
        {tiles.map((tile) => (
          <li key={`${tile.typeSlug}-${tile.slug}`}>
            <Link href={tile.href} prefetch={false} className="ltdd-hover-focus group relative block aspect-4-5 overflow-hidden rounded-s bg-surface-2">
              {tile.image ? <MediaImage media={tile.image} sizes="(min-width: 1024px) 25vw, 50vw" /> : null}
              <span className="absolute inset-x-0 bottom-0 bg-bg p-3 font-heading text-small font-bold uppercase tracking-wider">{tile.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
