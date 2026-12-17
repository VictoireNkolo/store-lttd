"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { media } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { MediaInUse } from "../../../application/media-errors";
import { cropMediaSchema, deleteMediaSchema, mediaDetailsSchema } from "../media-schemas";

export type MediaActionUsage = { entityType: string; entityName: string; field: string; href: string | null };
export type MediaActionResult = { ok?: string; error?: string; usages?: MediaActionUsage[]; fieldErrors?: Record<string, string> };

const text = () => getMessages().admin.media;

function errorResult(error: unknown): MediaActionResult {
  if (error instanceof MediaInUse) {
    return {
      error: text().errors.MEDIA_IN_USE,
      usages: error.usages.map(({ entityType, entityName, field, href }) => ({ entityType, entityName, field, href })),
    };
  }
  if (error instanceof DomainError) {
    const known = text().errors[error.code as keyof ReturnType<typeof text>["errors"]];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "media action failed");
  return { error: getMessages().admin.common.unexpected };
}

function refreshMedia(id?: string): void {
  revalidateTag("media");
  revalidatePath("/admin/medias");
  if (id) revalidatePath(`/admin/medias/${id}`);
}

export async function updateMediaDetailsAction(_previous: MediaActionResult, formData: FormData): Promise<MediaActionResult> {
  const actor = await requireAdminPermission("media", "manage");
  const parsed = mediaDetailsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.path[0] === "alt" ? text().errors.MEDIA_ALT_REQUIRED : getMessages().admin.common.invalid]));
    return { error: getMessages().admin.common.invalid, fieldErrors };
  }

  try {
    await media.updateDetails.execute({
      actor,
      id: parsed.data.id,
      alt: parsed.data.alt,
      folder: parsed.data.folder,
      focal: { x: parsed.data.focalX, y: parsed.data.focalY },
    });
  } catch (error) {
    return errorResult(error);
  }
  refreshMedia(parsed.data.id);
  return { ok: getMessages().admin.common.saved };
}

// Manual rectangle crop or its cancellation (decision of 17 Dec 2026): session, `media` manage, Zod, use case with its
// journal, then the pages that show the media.
export async function cropMediaAction(_previous: MediaActionResult, formData: FormData): Promise<MediaActionResult> {
  const actor = await requireAdminPermission("media", "manage");
  const parsed = cropMediaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  const input = parsed.data;

  try {
    await media.crop.execute({ actor, id: input.id, revision: input.revision, crop: input.intent === "apply" ? { left: input.left, top: input.top, width: input.width, height: input.height } : null });
  } catch (error) {
    return errorResult(error);
  }
  refreshMedia(input.id);
  return { ok: input.intent === "apply" ? text().crop.applied : text().crop.cancelled };
}

export async function deleteMediaAction(_previous: MediaActionResult, formData: FormData): Promise<MediaActionResult> {
  const actor = await requireAdminPermission("media", "manage");
  const parsed = deleteMediaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    await media.remove.execute({ actor, id: parsed.data.id });
  } catch (error) {
    return errorResult(error);
  }
  refreshMedia();
  redirect("/admin/medias?supprime=1");
}
