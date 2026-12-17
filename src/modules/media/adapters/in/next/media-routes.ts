import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { media } from "@/composition-root";
import { BodyTooLarge, readLimitedFormData } from "@/shared/http/limited-body";
import { ConcurrencyLimiter, positiveIntegerSetting, RateLimiter } from "@/shared/http/rate-limiter";
import { getMessages } from "@/shared/i18n/messages";
import { PRIVATE_MEDIA_FOLDERS, type PrivateMediaFolder } from "../../../application/media";
import { MediaTooLarge } from "../../../application/media-errors";
import { isPublicFileName, mimeOfPublicFile } from "../../../application/media-files";
import { toSummary } from "../../../application/media-summary";
import { MAX_UPLOAD_BYTES } from "../../../application/upload-policy";
import { mediaListQuerySchema, uploadFieldsSchema } from "../media-schemas";
import { authorizeMediaApi, jsonError, mediaErrorResponse } from "./media-api";

// Room for the multipart envelope around a file of the maximum size.
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const UPLOAD_WINDOW_MS = 10 * 60_000;
// Configurable so that a large import (or the E2E suite) is not blocked.
const uploadLimiter = new RateLimiter(positiveIntegerSetting(process.env.MEDIA_UPLOAD_RATE_LIMIT, 120), UPLOAD_WINDOW_MS);
// Uploads read at once per team member: each one may hold a file of the maximum size in memory.
const MAX_PARALLEL_UPLOADS = 3;
const parallelUploads = new ConcurrencyLimiter(MAX_PARALLEL_UPLOADS);
const text = () => getMessages().admin.media;

function refreshMedia(): void {
  revalidateTag("media");
  revalidatePath("/admin/medias");
}

// Reads the "file" part of a multipart request. The body is read up to the size limit whatever Content-Length says
// (a chunked request has none), so the server never buffers more than one file of the maximum size.
async function readFilePart(request: Request): Promise<{ form: FormData; file: File } | NextResponse> {
  let form: FormData;
  try {
    form = await readLimitedFormData(request, MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES);
  } catch (error) {
    if (error instanceof BodyTooLarge) return mediaErrorResponse(new MediaTooLarge(MAX_UPLOAD_BYTES));
    return jsonError(400, "INVALID_REQUEST", text().apiErrors.invalidRequest);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "INVALID_REQUEST", text().apiErrors.invalidRequest);
  return { form, file };
}

// Uploads and replacements per team member, before the body is read (security skill: rate limits): a number per
// window, and a few at once.
async function guardedUpload(userId: string, upload: () => Promise<NextResponse>): Promise<NextResponse> {
  const refused = (message: string) => {
    const response = jsonError(429, "MEDIA_RATE_LIMITED", message);
    response.headers.set("Retry-After", String(UPLOAD_WINDOW_MS / 1000));
    return response;
  };
  if (!uploadLimiter.allow(userId)) return refused(text().apiErrors.tooManyUploads);
  const outcome = await parallelUploads.run(userId, upload);
  return outcome.ran ? outcome.value : refused(text().apiErrors.tooManyParallelUploads);
}

// GET /api/media: list for the media picker (permission media, read).
export async function listMediaRoute(request: Request): Promise<NextResponse> {
  const access = await authorizeMediaApi(request, "read");
  if (access.response) return access.response;

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const query = mediaListQuerySchema.safeParse(params);
  if (!query.success) return jsonError(400, "INVALID_REQUEST", text().apiErrors.invalidRequest);

  const page = await media.library.list({ page: query.data.page, folder: query.data.folder, kind: query.data.kind, search: query.data.q || undefined });
  return NextResponse.json({
    items: page.items.map((item) => ({ ...toSummary(item.media), usageCount: item.usageCount })),
    total: page.total,
    page: page.page,
    pageCount: page.pageCount,
  });
}

async function storeUpload(request: Request, actor: { userId: string }): Promise<NextResponse> {
  const part = await readFilePart(request);
  if (part instanceof NextResponse) return part;
  const fields = uploadFieldsSchema.safeParse({ folder: part.form.get("folder") ?? undefined, alt: part.form.get("alt") ?? undefined });
  if (!fields.success) return jsonError(422, "INVALID_REQUEST", text().apiErrors.invalidRequest);

  try {
    const created = await media.upload.execute({
      actor,
      fileName: part.file.name,
      bytes: new Uint8Array(await part.file.arrayBuffer()),
      folder: fields.data.folder,
      alt: fields.data.alt,
    });
    refreshMedia();
    return NextResponse.json({ media: toSummary(created) }, { status: 201 });
  } catch (error) {
    return mediaErrorResponse(error);
  }
}

async function storeReplacement(request: Request, actor: { userId: string }, id: string): Promise<NextResponse> {
  const part = await readFilePart(request);
  if (part instanceof NextResponse) return part;
  try {
    const replaced = await media.replaceFile.execute({ actor, id, fileName: part.file.name, bytes: new Uint8Array(await part.file.arrayBuffer()) });
    refreshMedia();
    revalidatePath(`/admin/medias/${id}`);
    return NextResponse.json({ media: toSummary(replaced) });
  } catch (error) {
    return mediaErrorResponse(error);
  }
}

// POST /api/media: one file per request, so that the browser can show a progress bar and a refusal per file.
export async function uploadMediaRoute(request: Request): Promise<NextResponse> {
  const access = await authorizeMediaApi(request, "manage");
  if (access.response) return access.response;
  return guardedUpload(access.actor.userId, () => storeUpload(request, access.actor));
}

// PUT /api/media/[id]/file: replaces the file and keeps the identifier, so every reference keeps working.
export async function replaceMediaFileRoute(request: Request, id: string): Promise<NextResponse> {
  const access = await authorizeMediaApi(request, "manage");
  if (access.response) return access.response;
  return guardedUpload(access.actor.userId, () => storeReplacement(request, access.actor, id));
}

const SAFE_SEGMENT = /^[A-Za-z0-9-]{8,64}$/;
const SANDBOX_POLICY = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

// GET /medias/<id>/<revision>/<file>: public files. Only generated sizes, SVG and PDF are served (see isPublicFileName).
export async function serveMediaFileRoute(params: { id: string; revision: string; file: string }): Promise<Response> {
  const { id, revision, file } = params;
  if (!SAFE_SEGMENT.test(id) || !/^\d{1,6}$/.test(revision) || !isPublicFileName(file)) return new Response(null, { status: 404 });

  const bytes = await media.storage.get(`${id}/${revision}/${file}`);
  if (!bytes) return new Response(null, { status: 404 });

  const type = mimeOfPublicFile(file);
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Length": String(bytes.length),
    // A revision never changes: the URL of a replaced file is new.
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  // SVG and PDF are documents, not pictures: whatever they contain, the browser must not run anything from them.
  if (type !== "image/webp") headers["Content-Security-Policy"] = SANDBOX_POLICY;
  return new Response(bytes as BodyInit, { headers });
}

function privateFolderOf(value: string): PrivateMediaFolder | null {
  return (PRIVATE_MEDIA_FOLDERS as readonly string[]).includes(value) ? (value as PrivateMediaFolder) : null;
}

// POST /api/media/private/[folder]: one PDF into a private folder. Same limits as the other uploads.
export async function uploadPrivateDocumentRoute(request: Request, folderName: string): Promise<NextResponse> {
  const folder = privateFolderOf(folderName);
  if (!folder) return jsonError(404, "MEDIA_NOT_FOUND", text().errors.MEDIA_NOT_FOUND);
  const access = await authorizeMediaApi(request, "manage", media.privateFolderPermissions[folder]);
  if (access.response) return access.response;
  const { actor } = access;

  return guardedUpload(actor.userId, async () => {
    const part = await readFilePart(request);
    if (part instanceof NextResponse) return part;
    try {
      const created = await media.upload.execute({ actor, fileName: part.file.name, bytes: new Uint8Array(await part.file.arrayBuffer()), folder });
      return NextResponse.json({ document: { id: created.id, name: created.originalName, sizeKb: created.sizeKb } }, { status: 201 });
    } catch (error) {
      return mediaErrorResponse(error);
    }
  });
}

// RFC 6266 / 8187: a plain ASCII fallback for old clients, the real name as `filename*` with the characters outside
// `attr-char` (including ' ( ) *) percent-encoded.
function attachmentHeader(fileName: string): string {
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="consentement.pdf"; filename*=UTF-8''${encoded}`;
}

// GET /api/media/private/[folder]/[id]: downloads the document. Never cached, never displayed inline by the browser.
export async function downloadPrivateDocumentRoute(request: Request, folderName: string, id: string): Promise<Response> {
  const folder = privateFolderOf(folderName);
  if (!folder || !SAFE_SEGMENT.test(id)) return jsonError(404, "MEDIA_NOT_FOUND", text().errors.MEDIA_NOT_FOUND);
  const access = await authorizeMediaApi(request, "read", media.privateFolderPermissions[folder]);
  if (access.response) return access.response;

  try {
    const file = await media.privateDocuments.download(access.actor, id);
    return new Response(file.bytes as BodyInit, {
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(file.bytes.length),
        "Content-Disposition": attachmentHeader(file.fileName),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": SANDBOX_POLICY,
      },
    });
  } catch (error) {
    return mediaErrorResponse(error);
  }
}

// GET /api/media/[id]/source: the whole original of an image, reduced, to draw the crop area on (decision of 17 Dec
// 2026), at most 1600 px wide. Raster originals are never public: the team reads it with the `media` permission; the
// editor asks for it with its revision in the address, so the browser keeps it privately for a while.
export async function cropSourceRoute(request: Request, id: string): Promise<Response> {
  if (!SAFE_SEGMENT.test(id)) return jsonError(404, "MEDIA_NOT_FOUND", text().errors.MEDIA_NOT_FOUND);
  const access = await authorizeMediaApi(request, "read");
  if (access.response) return access.response;
  try {
    const rendered = await media.cropSource.execute(id);
    return new Response(rendered.bytes as BodyInit, {
      headers: { "Content-Type": "image/webp", "Content-Length": String(rendered.bytes.length), "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return mediaErrorResponse(error);
  }
}
