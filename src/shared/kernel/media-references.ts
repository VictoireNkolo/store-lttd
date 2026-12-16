import { DomainError } from "./errors";

export type MediaNotUsableReason = "missing" | "missingAlt" | "wrongKind" | "wrongVisibility";

const MESSAGES: Record<MediaNotUsableReason, string> = {
  missing: "A referenced media does not exist.",
  missingAlt: "A referenced media has no alternative text.",
  wrongKind: "A referenced media is not of an accepted kind.",
  wrongVisibility: "A referenced media is private where a public one is needed, or the other way round.",
};

export class MediaNotUsable extends DomainError {
  constructor(readonly reason: MediaNotUsableReason) {
    super("MEDIA_NOT_USABLE", MESSAGES[reason]);
  }
}

// Same values as the kinds of the media module (raster image, sanitized SVG, PDF).
export type ReferencedMediaKind = "image" | "svg" | "pdf";

// What a module needs from the media module's public port (MediaReader) before it stores a media identifier.
// `reserveForAttachment` is the write side of the check (the real port always has it; some test doubles do not).
export type MediaUsability = {
  usabilityOf(ids: string[]): Promise<{ id: string; hasAlt: boolean; kind?: ReferencedMediaKind; private?: boolean }[]>;
  reserveForAttachment?(ids: string[]): Promise<void>;
};

type UsabilityOptions = {
  altOptional?: boolean;
  // Accepted kinds; a media whose kind is unknown is then refused.
  kinds?: readonly ReferencedMediaKind[];
  // "public" (default): a media of a private folder is refused wherever it would be displayed. "private": the media must be
  // in a private folder (the image-rights documents of the ambassadors).
  visibility?: "public" | "private";
};

// The same check as a yes / no: for the content that comes back from the trash, whose files may have been removed since.
export async function areMediaUsable(reader: MediaUsability, ids: readonly (string | null | undefined)[], options: UsabilityOptions = {}): Promise<boolean> {
  try {
    await assertUsableMedia(reader, ids, options);
    return true;
  } catch (error) {
    if (error instanceof MediaNotUsable) return false;
    throw error;
  }
}

// A media can only be attached to a content if it exists and has its alternative text (BO-07 §3, §5),
// and, when the field says so, if it is of an accepted kind (a logo is never a PDF).
export async function assertUsableMedia(reader: MediaUsability, ids: readonly (string | null | undefined)[], options: UsabilityOptions = {}): Promise<void> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return;
  // Called from the transaction that stores the reference: the purge of the media waits for it (M1, M2).
  await reader.reserveForAttachment?.([...wanted].sort());
  const found = new Map((await reader.usabilityOf(wanted)).map((item) => [item.id, item]));
  for (const id of wanted) {
    const media = found.get(id);
    if (!media) throw new MediaNotUsable("missing");
    if (!options.altOptional && !media.hasAlt) throw new MediaNotUsable("missingAlt");
    if (options.kinds && !(media.kind && options.kinds.includes(media.kind))) throw new MediaNotUsable("wrongKind");
    if (Boolean(media.private) !== (options.visibility === "private")) throw new MediaNotUsable("wrongVisibility");
  }
}
