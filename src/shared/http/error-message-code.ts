import type { DomainError } from "@/shared/kernel/errors";
import { MediaNotUsable } from "@/shared/kernel/media-references";

// Message key of a domain error for the admin screens: a media of the wrong kind has its own message.
export function errorMessageCode(error: DomainError): string {
  return error instanceof MediaNotUsable && (error.reason === "wrongKind" || error.reason === "wrongVisibility") ? "MEDIA_WRONG_KIND" : error.code;
}
