import type { MediaKind } from "../application/media";

// `private`: the media lives in a private folder, which only the fields that declare it may reference.
export type UsableMedia = { id: string; hasAlt: boolean; kind: MediaKind; private?: boolean };

// Public port of the media module for the modules that attach media to their own contents:
// they must know that a media exists, has its alternative text (BO-07 §5) and is of the right kind before referencing it.
export interface MediaReader {
  usabilityOf(ids: string[]): Promise<UsableMedia[]>;
}
