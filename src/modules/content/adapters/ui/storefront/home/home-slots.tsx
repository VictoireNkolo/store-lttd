import type { ReactNode } from "react";
import { homeSocialSlot } from "@/modules/social/adapters/ui/home-social-slot";
import type { HomeSectionRecord } from "../../../../application/home-content";

// Sections of the home page whose content belongs to another lot. Each slot answers with a function that draws the
// section once the page knows its Roman numeral, or `null` when the section has nothing to show: it is then hidden
// and the numbering stays continuous (FO-02.1). The title and the surtitle come from the section (admin).
export type HomeSlotContext = { section: HomeSectionRecord };
export type SlotRenderer = (numeral: string | undefined) => ReactNode;
export type HomeSlot = (context: HomeSlotContext) => Promise<SlotRenderer | null>;

const nothingYet: HomeSlot = async () => null;

export const HOME_SLOTS: Record<"sales" | "ambassadors" | "story" | "social" | "partners", HomeSlot> = {
  // SLOT sales · V · banner of the current campaign with its countdown (orders and campaigns lot, FO-02 §V).
  sales: nothingYet,

  // SLOT ambassadors · VII · wall of looks, only ambassadors with a valid consent (content pages lot).
  ambassadors: nothingYet,

  // SLOT story · VIII · "Notre histoire" and "Nos récompenses" (content pages lot).
  story: nothingYet,

  // SLOT social · IX · "Suivez-nous" gallery and links (social networks lot).
  social: homeSocialSlot,

  // SLOT partners · X · strip of partners; its settings come from `storefront.content.homeSettings().partnersBlock`.
  partners: nothingYet,
};
