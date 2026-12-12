export type UsableMedia = { id: string; hasAlt: boolean };

// Public port of the media module for the modules that attach media to their own contents:
// they must know that a media exists and has its alternative text (BO-07 §5) before referencing it.
export interface MediaReader {
  usabilityOf(ids: string[]): Promise<UsableMedia[]>;
}
