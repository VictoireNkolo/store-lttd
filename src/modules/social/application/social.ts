export const SOCIAL_NETWORKS = ["facebook", "instagram", "tiktok", "youtube", "x", "whatsappChannel"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

export type SocialAccount = { id: string; network: SocialNetwork; name: string; url: string; showOnSite: boolean; position: number };

// What the storefront shows: only accounts that have an address (BO-08.5).
export type PublicSocialAccount = { network: SocialNetwork; name: string; url: string };

export type AccountInput = { name: string; url: string; showOnSite: boolean };

export const POST_STATUSES = ["draft", "scheduled", "published", "failed"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];
export type NetworkStatus = { status: PostStatus; publishedUrl?: string };

export type PostInput = {
  title: string;
  contentType: string | null;
  contentId: string | null;
  link: string | null;
  networks: SocialNetwork[];
  // By network; the `default` key is the common text.
  texts: Record<string, string>;
  sourceMediaId: string | null;
  scheduledAt: Date | null;
};

export type SocialPost = PostInput & { id: string; statusByNetwork: Partial<Record<SocialNetwork, NetworkStatus>>; authorId: string; createdAt: Date };

export const POST_TITLE_MAX = 120;
export const POST_TEXT_MAX = 2200;

export const VISUAL_FORMATS = {
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
} as const;
export type VisualFormat = keyof typeof VISUAL_FORMATS;

export type StatsRange = { from: Date; to: Date };

export type SocialStatistics = {
  // By origin network (utm_source): landings and transmitted orders.
  byNetwork: { source: string; visits: number; orders: number }[];
  sharesByChannel: { channel: string; count: number }[];
  topShared: { contentType: string; contentId: string; count: number }[];
};
