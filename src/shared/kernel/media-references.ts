import { DomainError } from "./errors";

export class MediaNotUsable extends DomainError {
  constructor(readonly reason: "missing" | "missingAlt") {
    super("MEDIA_NOT_USABLE", reason === "missing" ? "A referenced media does not exist." : "A referenced media has no alternative text.");
  }
}

// What a module needs from the media module's public port (MediaReader) before it stores a media identifier.
export type MediaUsability = { usabilityOf(ids: string[]): Promise<{ id: string; hasAlt: boolean }[]> };

// A media can only be attached to a content if it exists and has its alternative text (BO-07 §3, §5).
export async function assertUsableMedia(reader: MediaUsability, ids: readonly (string | null | undefined)[], options: { altOptional?: boolean } = {}): Promise<void> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return;
  const found = new Map((await reader.usabilityOf(wanted)).map((item) => [item.id, item.hasAlt]));
  for (const id of wanted) {
    if (!found.has(id)) throw new MediaNotUsable("missing");
    if (!options.altOptional && !found.get(id)) throw new MediaNotUsable("missingAlt");
  }
}
