import type { MediaKind } from "../application/media";

export type UsableMedia = { id: string; hasAlt: boolean; kind: MediaKind };

// Public port of the media module for the modules that attach media to their own contents:
// they must know that a media exists, has its alternative text (BO-07 §5) and is of the right kind before referencing it.
export interface MediaReader {
  usabilityOf(ids: string[]): Promise<UsableMedia[]>;
}
