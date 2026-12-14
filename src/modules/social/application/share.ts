import { ShareSettingsInvalid } from "./social-errors";

export const SHARE_CHANNELS = ["native", "whatsapp", "facebook", "x", "telegram", "copy"] as const;
export type ShareChannel = (typeof SHARE_CHANNELS)[number];

export const SHARE_CONTENT_TYPES = ["product", "category", "brand", "series", "campaign", "page", "ambassador", "reward"] as const;
export type ShareContentType = (typeof SHARE_CONTENT_TYPES)[number];

export type ShareSettings = {
  // Enabled channels, in display order.
  channels: ShareChannel[];
  templates: Record<ShareContentType, string>;
  hashtags: string;
  defaultImageId: string | null;
  // Photos of the "Suivez-nous" section of the home page (media identifiers, in order).
  galleryIds: string[];
};

export const SHARE_TEMPLATE_MAX = 280;
export const HASHTAGS_MAX = 120;
export const GALLERY_MAX = 6;
// Former motto hashtag, withdrawn (docs/commun/07): refused everywhere.
const FORBIDDEN_HASHTAG = "toujoursbientravailleretattendre";
const HASHTAG_LIST = /^#[\p{L}\p{N}_]+(?: #[\p{L}\p{N}_]+)*$/u;

export const DEFAULT_SHARE_SETTINGS: ShareSettings = {
  channels: ["native", "whatsapp", "facebook", "copy"],
  templates: {
    product: "{nom} – {prix_promo} {lien}",
    category: "{nom} chez LTDD {lien}",
    brand: "{nom}, une marque à découvrir chez LTDD {lien}",
    series: "La série {nom} {lien}",
    campaign: "{nom} chez LTDD {lien}",
    page: "{nom} {lien}",
    ambassador: "{nom} porte LTDD {lien}",
    reward: "{nom} {lien}",
  },
  hashtags: "#LTDD #LeTempsDeDieu",
  defaultImageId: null,
  galleryIds: [],
};

function containsForbiddenHashtag(text: string): boolean {
  return text.toLowerCase().replace(/[\s#]/g, "").includes(FORBIDDEN_HASHTAG);
}

// BO-08 §2: known and distinct channels, templates that carry the link, hashtags written as words after "#",
// and never the former hashtag (BO-08.4, FO-08.6).
export function validateShareSettings(raw: ShareSettings): ShareSettings {
  const known = new Set<string>(SHARE_CHANNELS);
  if (raw.channels.some((channel) => !known.has(channel)) || new Set(raw.channels).size !== raw.channels.length) throw new ShareSettingsInvalid("channels");

  const hashtags = raw.hashtags.trim().replace(/\s+/g, " ");
  if (containsForbiddenHashtag(hashtags)) throw new ShareSettingsInvalid("forbiddenHashtag");
  if (hashtags.length > HASHTAGS_MAX || (hashtags !== "" && !HASHTAG_LIST.test(hashtags))) throw new ShareSettingsInvalid("hashtags");

  const templates = {} as Record<ShareContentType, string>;
  for (const type of SHARE_CONTENT_TYPES) {
    const template = (raw.templates[type] ?? "").trim();
    if (containsForbiddenHashtag(template)) throw new ShareSettingsInvalid("forbiddenHashtag");
    if (template === "" || template.length > SHARE_TEMPLATE_MAX || !template.includes("{lien}")) throw new ShareSettingsInvalid("template");
    templates[type] = template;
  }
  if (raw.galleryIds.length > GALLERY_MAX || new Set(raw.galleryIds).size !== raw.galleryIds.length) throw new ShareSettingsInvalid("gallery");
  return { channels: raw.channels, templates, hashtags, defaultImageId: raw.defaultImageId, galleryIds: raw.galleryIds };
}

// What is shared: prices arrive formatted, with the same values as the card (docs/front-office/08 §2).
export type ShareSubject = {
  contentType: ShareContentType;
  contentId: string;
  name: string;
  brand: string;
  referencePrice: string | null;
  displayedPrice: string | null;
  // Public path, without query string.
  path: string;
};

export type ShareContext = { origin: string; insteadOf: string };

export type ShareLink = {
  channel: ShareChannel;
  // Shared address with its utm.
  url: string;
  text: string;
  // Address to open for the channels that have a web link; null for the native sheet and the copy.
  href: string | null;
};

export type ShareView = { title: string; contentType: ShareContentType; contentId: string; channels: ShareLink[] };

const UTM_SOURCE: Record<ShareChannel, string> = { native: "natif", whatsapp: "whatsapp", facebook: "facebook", x: "x", telegram: "telegram", copy: "copie" };
const UTM_CAMPAIGN: Record<ShareContentType, string> = {
  product: "produit",
  category: "categorie",
  brand: "marque",
  series: "serie",
  campaign: "soldes",
  page: "page",
  ambassador: "ambassadeur",
  reward: "recompense",
};

// FO-08 §3: utm_source = channel, utm_medium = partage, utm_campaign = content type.
export function withUtm(url: string, source: string, campaign: string): string {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}utm_source=${encodeURIComponent(source)}&utm_medium=partage&utm_campaign=${encodeURIComponent(campaign)}`;
}

function priceVariables(subject: ShareSubject, insteadOf: string): { prix: string; prix_promo: string } {
  const reference = subject.referencePrice ?? "";
  const displayed = subject.displayedPrice ?? reference;
  const discounted = reference !== "" && displayed !== "" && reference !== displayed;
  return { prix: reference, prix_promo: discounted ? `${displayed} (${insteadOf} ${reference})` : displayed };
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole).replace(/\s+/g, " ").trim();
}

function withHashtags(text: string, hashtags: string): string {
  return hashtags === "" ? text : `${text} ${hashtags}`;
}

function hrefOf(channel: ShareChannel, text: string, textWithLink: string, url: string): string | null {
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(textWithLink)}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    case "x":
      return `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    case "telegram":
      return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    default:
      return null;
  }
}

// Text of a publication draft: the template filled with the product, the link kept as `{lien}` so that each
// network gets its own utm when the text is copied (see `publicationText`).
export function draftText(settings: ShareSettings, subject: ShareSubject, insteadOf: string): string {
  const values = { nom: subject.name, marque: subject.brand, ...priceVariables(subject, insteadOf), lien: "{lien}" };
  return withHashtags(fill(settings.templates[subject.contentType], values), settings.hashtags);
}

export const PUBLICATION_CAMPAIGN = "publication";

// Ready-to-copy text of a publication for one network (BO-08.3).
export function publicationText(text: string, link: string | null, network: string): string {
  const url = link ? withUtm(link, network, PUBLICATION_CAMPAIGN) : "";
  return text.replaceAll("{lien}", url).replace(/[ \t]+\n/g, "\n").trim();
}

// The text and the links of every enabled channel, ready for the share button (pure: used by the server and the client).
export function buildShare(settings: ShareSettings, subject: ShareSubject, context: ShareContext): ShareView {
  const base = `${context.origin}${subject.path}`;
  const prices = priceVariables(subject, context.insteadOf);
  const template = settings.templates[subject.contentType];
  const channels = settings.channels.map((channel): ShareLink => {
    const url = withUtm(base, UTM_SOURCE[channel], UTM_CAMPAIGN[subject.contentType]);
    const values = { nom: subject.name, marque: subject.brand, ...prices };
    const withoutLink = withHashtags(fill(template, { ...values, lien: "" }), settings.hashtags);
    const withLink = withHashtags(fill(template, { ...values, lien: url }), settings.hashtags);
    const text = channel === "whatsapp" || channel === "copy" ? withLink : withoutLink;
    return { channel, url, text, href: hrefOf(channel, withoutLink, withLink, url) };
  });
  return { title: subject.name, contentType: subject.contentType, contentId: subject.contentId, channels };
}
