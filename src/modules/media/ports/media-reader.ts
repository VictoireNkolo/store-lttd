import type { MediaKind } from "../application/media";

// `private`: the media lives in a private folder, which only the fields that declare it may reference.
export type UsableMedia = { id: string; hasAlt: boolean; kind: MediaKind; private?: boolean };

// Public port of the media module for the modules that attach media to their own contents:
// they must know that a media exists, has its alternative text (BO-07 §5) and is of the right kind before referencing it.
export interface MediaReader {
  // A plain read: no lock, no write (the dashboard reads it too).
  usabilityOf(ids: string[]): Promise<UsableMedia[]>;
  // The write side of an attachment, called by `assertUsableMedia` in the transaction that stores the reference: the
  // rows stay locked until it ends (FOR UPDATE, in identifier order), so the orphan purge and DeleteMedia wait for it,
  // then see the new use (M1); and their orphan delay restarts, so a media attached then detached between two passes
  // of the purge waits its full delay again (M2).
  reserveForAttachment(ids: string[]): Promise<void>;
}
