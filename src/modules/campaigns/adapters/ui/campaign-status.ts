import type { StatusTone } from "@/shared/ui/status-badge";
import type { CampaignStatus } from "../../application/campaign";

export const CAMPAIGN_STATUS_TONES: Record<CampaignStatus, StatusTone> = {
  active: "success",
  scheduled: "outline",
  ended: "neutral",
  disabled: "neutral",
};

export const DOUALA_DATE_TIME = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Douala" });
