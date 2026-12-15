"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { campaigns } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/kernel/media-references";
import { logger } from "@/shared/logging/logger";
import { CampaignInvalid } from "../../../application/campaign-admin";
import { CAMPAIGNS_CACHE_TAG } from "../../../ports/campaign-showcase";
import { campaignFormSchema, campaignFormValues, toCampaignDraft } from "../campaign-schemas";

export type CampaignActionResult = { ok?: string; error?: string };

const text = () => getMessages().commerce.admin.campaigns;

// Every page that shows a price or a campaign (cards, modal, home banner, menu, announcement bar).
function refreshStorefront(): void {
  revalidateTag(CAMPAIGNS_CACHE_TAG);
  revalidateTag("products");
  revalidateTag("home");
  revalidatePath("/admin/soldes");
}

function errorResult(error: unknown): CampaignActionResult {
  if (error instanceof CampaignInvalid) return { error: error.issues.map((issue) => text().errors[issue]).join(" ") };
  if (error instanceof DomainError) {
    const known = text().errors[errorMessageCode(error) as keyof ReturnType<typeof text>["errors"]];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "campaign action failed");
  return { error: getMessages().admin.common.unexpected };
}

function campaignIdOf(data: FormData): string | null {
  const value = data.get("campaignId");
  return typeof value === "string" && value !== "" ? value : null;
}

export async function saveCampaignAction(_previous: CampaignActionResult, data: FormData): Promise<CampaignActionResult> {
  const actor = await requireAdminPermission("campaigns", "manage");
  const campaignId = campaignIdOf(data);
  const parsed = campaignFormSchema.safeParse(campaignFormValues(data));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  let savedId: string;
  try {
    savedId = (await campaigns.save.execute({ actor, campaignId, draft: toCampaignDraft(parsed.data) })).campaignId;
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  if (!campaignId) redirect(`/admin/soldes/${savedId}?cree=1`);
  revalidatePath(`/admin/soldes/${campaignId}`);
  return { ok: getMessages().admin.common.saved };
}

export async function duplicateCampaignAction(_previous: CampaignActionResult, data: FormData): Promise<CampaignActionResult> {
  const actor = await requireAdminPermission("campaigns", "manage");
  const campaignId = campaignIdOf(data);
  if (!campaignId) return { error: getMessages().admin.common.invalid };
  let copyId: string;
  try {
    copyId = (await campaigns.duplicate.execute({ actor, campaignId })).campaignId;
  } catch (error) {
    return errorResult(error);
  }
  revalidatePath("/admin/soldes");
  redirect(`/admin/soldes/${copyId}?copie=1`);
}

export async function deleteCampaignAction(_previous: CampaignActionResult, data: FormData): Promise<CampaignActionResult> {
  const actor = await requireAdminPermission("campaigns", "manage");
  const campaignId = campaignIdOf(data);
  if (!campaignId) return { error: getMessages().admin.common.invalid };
  try {
    await campaigns.remove.execute({ actor, campaignId });
  } catch (error) {
    return errorResult(error);
  }
  refreshStorefront();
  redirect("/admin/soldes?supprimee=1");
}
