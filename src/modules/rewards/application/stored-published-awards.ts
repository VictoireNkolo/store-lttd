import type { AwardRepository, AwardWithCategory } from "../ports/award-repository";
import type { PublishedAwards } from "../ports/published-awards";
import { keyFiguresOf, sortAwards, type AwardOrder, type KeyFigures, type PublicAward } from "./award";

function toPublic(award: AwardWithCategory): PublicAward {
  return {
    slug: award.slug,
    name: award.name,
    event: award.event,
    organizer: award.organizer,
    category: award.categoryId && award.categoryName ? { id: award.categoryId, name: award.categoryName } : null,
    year: award.year,
    month: award.month,
    location: award.location,
    laureate: award.laureate,
    presentation: award.presentation,
    photoId: award.photoId,
    trophyPhotoId: award.trophyPhotoId,
    certificateId: award.certificateId,
    ceremonyPhotoIds: award.ceremonyPhotoIds,
    externalLink: award.externalLink,
    productIds: award.productIds,
  };
}

export class StoredPublishedAwards implements PublishedAwards {
  constructor(private readonly awards: AwardRepository) {}

  async list(options: { order?: AwardOrder; year?: number; categoryId?: string } = {}): Promise<PublicAward[]> {
    const published = (await this.awards.list()).filter((award) => award.status === "published");
    const kept = published.filter((award) => (!options.year || award.year === options.year) && (!options.categoryId || award.categoryId === options.categoryId));
    return sortAwards(kept, options.order ?? "chronological").map(toPublic);
  }

  async forHome(): Promise<PublicAward[]> {
    const published = (await this.awards.list()).filter((award) => award.status === "published" && award.showOnHome);
    return sortAwards(published, "chronological").map(toPublic);
  }

  async hasAwards(): Promise<boolean> {
    return (await this.awards.list()).some((award) => award.status === "published");
  }

  async keyFigures(): Promise<KeyFigures> {
    return keyFiguresOf(await this.list());
  }
}
