"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { contentAdmin, media } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import type { HomeSettings, HomeSettingsGroup } from "../../../application/home-content";
import { announcementSchema, bannerSchema, directionSchema, idSchema, sectionSchema, SETTINGS_SCHEMAS, settingsGroupSchema, slideSchema, trustSchema } from "../home-schemas";

export type HomeResult = { ok?: string; error?: string };

const text = () => getMessages().adminHome;
const ENTITIES = ["slide", "announcement", "banner", "trust"] as const;
const entitySchema = z.enum(ENTITIES);
const TABS = { slide: "slides", announcement: "bandeau", banner: "bannieres", trust: "reassurance" } as const;

function refresh(tab?: string): void {
  revalidateTag("home");
  revalidatePath("/admin/accueil");
  if (tab) revalidatePath(`/admin/accueil?onglet=${tab}`);
}

function failure(error: unknown): HomeResult {
  const messages = text();
  if (error instanceof z.ZodError) return { error: getMessages().admin.common.invalid };
  if (error instanceof DomainError && "reason" in error && typeof error.reason === "string" && error.reason in messages.reasons) {
    return { error: messages.reasons[error.reason as keyof typeof messages.reasons] };
  }
  if (error instanceof DomainError && error.code in messages.errors) return { error: messages.errors[error.code as keyof typeof messages.errors] };
  logger.error({ err: error }, "home action failed");
  return { error: getMessages().admin.common.unexpected };
}

// A media can only be used on the storefront once it exists and has its alternative text (BO-07 §5).
async function assertUsable(ids: (string | null)[]): Promise<void> {
  const wanted = ids.filter((id): id is string => id !== null);
  const found = await media.library.summaries(wanted);
  if (found.length !== new Set(wanted).size || found.some((summary) => summary.alt.trim() === "")) throw new z.ZodError([]);
}

export async function saveSectionAction(_previous: HomeResult, formData: FormData): Promise<HomeResult> {
  const actor = await requireAdminPermission("home", "manage");
  try {
    const { key, ...input } = sectionSchema.parse(Object.fromEntries(formData));
    await contentAdmin.homeWrite((admin) => admin.saveSection(actor, key, input));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}

export async function moveSectionAction(_previous: HomeResult, formData: FormData): Promise<HomeResult> {
  const actor = await requireAdminPermission("home", "manage");
  try {
    const { key } = sectionSchema.pick({ key: true }).parse(Object.fromEntries(formData));
    await contentAdmin.homeWrite((admin) => admin.moveSection(actor, key, directionSchema.parse(formData.get("direction"))));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}

export async function saveItemAction(_previous: HomeResult, formData: FormData): Promise<HomeResult> {
  const actor = await requireAdminPermission("home", "manage");
  try {
    const entity = entitySchema.parse(formData.get("entity"));
    const rawId = formData.get("id");
    const id = typeof rawId === "string" && rawId !== "" ? idSchema.parse(rawId) : null;
    const values = Object.fromEntries(formData);
    await contentAdmin.homeWrite(async (admin) => {
      switch (entity) {
        case "slide": {
          const input = slideSchema.parse(values);
          await assertUsable([input.imageId, input.mobileImageId]);
          return admin.saveSlide(actor, id, input);
        }
        case "announcement":
          return admin.saveAnnouncement(actor, id, announcementSchema.parse(values));
        case "banner": {
          const input = bannerSchema.parse(values);
          await assertUsable([input.imageId, input.mobileImageId]);
          return admin.saveBanner(actor, id, input);
        }
        case "trust":
          return admin.saveTrustItem(actor, id, trustSchema.parse(values));
      }
    });
    refresh(TABS[entity]);
  } catch (error) {
    return failure(error);
  }
  return { ok: text().saved };
}

export async function deleteItemAction(_previous: HomeResult, formData: FormData): Promise<HomeResult> {
  const actor = await requireAdminPermission("home", "manage");
  try {
    const entity = entitySchema.parse(formData.get("entity"));
    const id = idSchema.parse(formData.get("id"));
    await contentAdmin.homeWrite(async (admin) => {
      if (entity === "slide") return admin.deleteSlide(actor, id);
      if (entity === "announcement") return admin.deleteAnnouncement(actor, id);
      if (entity === "banner") return admin.deleteBanner(actor, id);
      return admin.deleteTrustItem(actor, id);
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().deleted };
}

export async function moveItemAction(_previous: HomeResult, formData: FormData): Promise<HomeResult> {
  const actor = await requireAdminPermission("home", "manage");
  try {
    const entity = entitySchema.parse(formData.get("entity"));
    const id = idSchema.parse(formData.get("id"));
    const direction = directionSchema.parse(formData.get("direction"));
    await contentAdmin.homeWrite(async (admin) => {
      if (entity === "slide") return admin.moveSlide(actor, id, direction);
      if (entity === "announcement") return admin.moveAnnouncement(actor, id, direction);
      if (entity === "banner") return admin.moveBanner(actor, id, direction);
      return admin.moveTrustItem(actor, id, direction);
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}

// Featured settings need the `featured` right, every other group the `home` right (docs/back-office/02).
export async function saveHomeSettingsAction(_previous: HomeResult, formData: FormData): Promise<HomeResult> {
  const group = settingsGroupSchema.safeParse(formData.get("group"));
  if (!group.success) return { error: getMessages().admin.common.invalid };
  const actor = await requireAdminPermission(group.data === "featured" ? "featured" : "home", "manage");
  try {
    const values = SETTINGS_SCHEMAS[group.data].parse(Object.fromEntries(formData)) as HomeSettings[HomeSettingsGroup];
    if (group.data === "animations") await assertUsable([(values as HomeSettings["animations"]).introLogoMediaId]);
    await contentAdmin.homeWrite((admin) => admin.saveSettings(actor, group.data, values as never));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}
