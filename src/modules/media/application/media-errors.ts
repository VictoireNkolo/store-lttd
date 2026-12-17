import { DomainError } from "@/shared/kernel/errors";
import type { MediaUsage } from "../ports/media-usage-source";

export class MediaNotFound extends DomainError {
  constructor() {
    super("MEDIA_NOT_FOUND", "Media not found.");
  }
}

export class EmptyUpload extends DomainError {
  constructor() {
    super("MEDIA_EMPTY", "The file is empty.");
  }
}

export class MediaTooLarge extends DomainError {
  constructor(readonly maxBytes: number) {
    super("MEDIA_TOO_LARGE", `The file exceeds ${maxBytes} bytes.`);
  }
}

// The real type comes from the file signature, never from the extension or the declared MIME type.
export class UnsupportedMediaType extends DomainError {
  constructor() {
    super("MEDIA_UNSUPPORTED_TYPE", "This file type is not allowed.");
  }
}

export class UnsupportedMediaTypeForFolder extends DomainError {
  constructor(readonly folder: string) {
    super("MEDIA_UNSUPPORTED_TYPE_FOR_FOLDER", `This file type is not allowed in the "${folder}" folder.`);
  }
}

export class UnreadableMedia extends DomainError {
  constructor() {
    super("MEDIA_UNREADABLE", "The file cannot be read as a valid image.");
  }
}

export class UnsafeSvg extends DomainError {
  constructor() {
    super("MEDIA_UNSAFE_SVG", "The SVG file is not valid or contains forbidden content.");
  }
}

export class ReplacementKindMismatch extends DomainError {
  constructor() {
    super("MEDIA_REPLACEMENT_KIND_MISMATCH", "The replacement must be of the same kind as the current file.");
  }
}

export class MediaAltRequired extends DomainError {
  constructor() {
    super("MEDIA_ALT_REQUIRED", "The alternative text is required.");
  }
}

export class InvalidFocalPoint extends DomainError {
  constructor() {
    super("MEDIA_INVALID_FOCAL_POINT", "The focal point must be between 0 and 100 on both axes.");
  }
}

// Manual crop (decision of 17 Dec 2026): an area inside the picture, large enough to give a usable image.
export class InvalidCropArea extends DomainError {
  constructor() {
    super("MEDIA_INVALID_CROP", "The crop area must be inside the picture and at least 32 pixels on each side.");
  }
}

// The media changed (another revision was saved) since the screen was loaded: the change is refused, nothing is lost.
export class MediaRevisionConflict extends DomainError {
  constructor() {
    super("MEDIA_REVISION_CONFLICT", "The media was changed meanwhile: reload it before changing it again.");
  }
}

// Deletion blocked by the contents that use the media (BO-07.6): the message lists them.
export class MediaInUse extends DomainError {
  constructor(readonly usages: MediaUsage[]) {
    super("MEDIA_IN_USE", `Deletion blocked: the media is used ${usages.length} time(s).`);
  }
}
