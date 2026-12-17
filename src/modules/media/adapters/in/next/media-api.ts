import "server-only";
import { NextResponse } from "next/server";
import { authorizeAdminApi } from "@/modules/identity/adapters/in/next/api-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";

const messages = () => getMessages().admin.media;

export function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ code, message }, { status });
}

// The permissions that give access to the media API: the library itself, and the owner of a private folder.
export type MediaApiPermission = Parameters<typeof authorizeAdminApi>[1];

type MediaApiAccess = { actor: { userId: string }; response?: never } | { actor?: never; response: NextResponse };

// Same checks as the admin pages and actions (BO-02 §3), answered as JSON for the browser code that calls the API.
export async function authorizeMediaApi(request: Request, level: "read" | "manage", key: MediaApiPermission = "media"): Promise<MediaApiAccess> {
  const access = await authorizeAdminApi(request, key, level);
  if (access.actor) return { actor: access.actor };
  if (access.denied === "unauthenticated") return { response: jsonError(401, "UNAUTHENTICATED", messages().apiErrors.unauthenticated) };
  return { response: jsonError(403, "FORBIDDEN", messages().apiErrors.forbidden) };
}

const STATUS_BY_CODE: Record<string, number> = {
  MEDIA_NOT_FOUND: 404,
  MEDIA_EMPTY: 422,
  MEDIA_TOO_LARGE: 413,
  MEDIA_UNSUPPORTED_TYPE: 415,
  MEDIA_UNSUPPORTED_TYPE_FOR_FOLDER: 415,
  MEDIA_UNREADABLE: 422,
  MEDIA_UNSAFE_SVG: 422,
  MEDIA_REPLACEMENT_KIND_MISMATCH: 409,
  MEDIA_ALT_REQUIRED: 422,
  MEDIA_INVALID_FOCAL_POINT: 422,
  MEDIA_INVALID_CROP: 422,
  MEDIA_REVISION_CONFLICT: 409,
  MEDIA_IN_USE: 409,
};

// Expected business errors become a readable message; anything else is logged and reported as a generic failure.
export function mediaErrorResponse(error: unknown): NextResponse {
  if (error instanceof DomainError) {
    const known = messages().errors[error.code as keyof ReturnType<typeof messages>["errors"]];
    if (known) return jsonError(STATUS_BY_CODE[error.code] ?? 400, error.code, known);
  }
  logger.error({ err: error }, "media request failed");
  return jsonError(500, "UNEXPECTED", getMessages().admin.common.unexpected);
}
