"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { contentAdmin } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { POPULAR_SEARCHES_CACHE_TAG } from "../../out/cached-storefront-content";
import { directionSchema, idSchema } from "../navigation-schemas";
import { popularSearchSchema } from "../popular-search-schemas";

export type PopularSearchResult = { ok?: string; error?: string };

const text = () => getMessages().adminMenus.popularSearches;

function refresh(): void {
  revalidateTag(POPULAR_SEARCHES_CACHE_TAG);
  revalidatePath("/admin/menus");
}

function failure(error: unknown): PopularSearchResult {
  if (error instanceof z.ZodError) return { error: getMessages().admin.common.invalid };
  if (error instanceof DomainError && error.code === "INVALID_POPULAR_SEARCH") {
    const reason = (error as DomainError & { reason: keyof ReturnType<typeof text>["errors"] }).reason;
    return { error: text().errors[reason] };
  }
  if (error instanceof DomainError && error.code === "NOT_FOUND") return { error: text().errors.notFound };
  logger.error({ err: error }, "popular search action failed");
  return { error: getMessages().admin.common.unexpected };
}

async function run(work: (actor: Awaited<ReturnType<typeof requireAdminPermission>>) => Promise<unknown>, success: string): Promise<PopularSearchResult> {
  const actor = await requireAdminPermission("menus", "manage");
  try {
    await work(actor);
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: success };
}

export async function addPopularSearchAction(_previous: PopularSearchResult, formData: FormData): Promise<PopularSearchResult> {
  return run(async (actor) => {
    const { term } = popularSearchSchema.parse(Object.fromEntries(formData));
    await contentAdmin.popularSearchWrite((admin) => admin.add(actor, term));
  }, text().added);
}

export async function renamePopularSearchAction(_previous: PopularSearchResult, formData: FormData): Promise<PopularSearchResult> {
  return run(async (actor) => {
    const { term } = popularSearchSchema.parse(Object.fromEntries(formData));
    const id = idSchema.parse(formData.get("id"));
    await contentAdmin.popularSearchWrite((admin) => admin.rename(actor, id, term));
  }, text().saved);
}

export async function removePopularSearchAction(_previous: PopularSearchResult, formData: FormData): Promise<PopularSearchResult> {
  return run(async (actor) => {
    const id = idSchema.parse(formData.get("id"));
    await contentAdmin.popularSearchWrite((admin) => admin.remove(actor, id));
  }, text().removed);
}

export async function movePopularSearchAction(_previous: PopularSearchResult, formData: FormData): Promise<PopularSearchResult> {
  return run(async (actor) => {
    const id = idSchema.parse(formData.get("id"));
    const direction = directionSchema.parse(formData.get("direction"));
    await contentAdmin.popularSearchWrite((admin) => admin.move(actor, id, direction));
  }, text().moved);
}
