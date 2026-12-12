import type { AwardOrder, KeyFigures, PublicAward } from "../application/award";

// Public port of the rewards module (page, home block). Only published awards are returned.
export interface PublishedAwards {
  list(options?: { order?: AwardOrder; year?: number; categoryId?: string }): Promise<PublicAward[]>;
  // Awards of the home page ("Mettre en avant sur l'accueil"); empty: the block is hidden.
  forHome(): Promise<PublicAward[]>;
  // False: the page answers 404 and its menu entry and home block disappear (docs/front-office/07 §4).
  hasAwards(): Promise<boolean>;
  keyFigures(): Promise<KeyFigures>;
}
