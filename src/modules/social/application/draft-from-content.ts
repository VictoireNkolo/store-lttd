import { fcfa, formatPrice } from "@/shared/kernel/money";
import type { PublishableContents } from "../ports/publishable-contents";
import { draftText, type ShareSettings } from "./share";
import type { PublishableContent } from "./publish-link";

// Permission that reads the module a content comes from: a publication is never prefilled from a module the actor may not read.
export const SOURCE_PERMISSION: Record<PublishableContent, "products" | "campaigns" | "pages"> = { product: "products", campaign: "campaigns", page: "pages" };

export type PostDraft = { title: string; contentType: string; contentId: string; link: string; text: string; sourceMediaId: string | null; contentName: string };

type Dependencies = {
  contents: PublishableContents;
  settings: { get(): Promise<ShareSettings> };
  origin: string;
  // "au lieu de" of the shared text for a discounted price.
  insteadOf: string;
};

// Prefills the creation of a publication from a product, a campaign or a page (BO-08 §3). Null when the actor may not read the
// source module, when the content is unknown, or when there is nothing to announce (hidden product, ended campaign, draft page).
export class DraftFromContent {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { type: PublishableContent; id: string; canRead: (permission: "products" | "campaigns" | "pages") => boolean }): Promise<PostDraft | null> {
    if (!input.canRead(SOURCE_PERMISSION[input.type])) return null;
    const content = await this.deps.contents.find(input.type, input.id);
    if (!content || !content.live) return null;

    const settings = await this.deps.settings.get();
    const text = draftText(
      settings,
      {
        contentType: input.type,
        contentId: content.id,
        name: content.name,
        brand: content.brand,
        referencePrice: content.referencePrice === null ? null : formatPrice(fcfa(content.referencePrice)),
        displayedPrice: content.displayedPrice === null ? null : formatPrice(fcfa(content.displayedPrice)),
        path: content.path,
      },
      this.deps.insteadOf,
    );
    return { title: content.name, contentType: input.type, contentId: content.id, link: `${this.deps.origin}${content.path}`, text, sourceMediaId: content.imageId, contentName: content.name };
  }
}
