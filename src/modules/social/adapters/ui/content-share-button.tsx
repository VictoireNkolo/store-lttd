"use client";

import { ShareButton, type ShareSubject } from "./share-button";

export type ContentShareTarget = { contentType: ShareSubject["contentType"]; contentId: string; path: string };

type ContentShareButtonProps = { name: string; target: ContentShareTarget; brand?: string; className?: string };

// Share button of a page, a category, a brand, a series, a campaign, an ambassador or a reward (no price).
export function ContentShareButton({ name, target, brand = "", className }: ContentShareButtonProps) {
  return <ShareButton showLabel className={className} subject={{ ...target, name, brand, referencePrice: null, displayedPrice: null }} />;
}
