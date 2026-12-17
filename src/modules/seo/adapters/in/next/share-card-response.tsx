import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { campaigns, pages, seo, storefront } from "@/composition-root";
import { readRequestContext } from "@/shared/http/request-context";
import { ConcurrencyLimiter, positiveIntegerSetting, RateLimiter } from "@/shared/http/rate-limiter";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { contentShareCardPath, productShareCardPath, SHARE_CARD_SIZE, splitCardName, type ShareCardContent, type ShareCardKind } from "../../../application/share-card";

// Colors of the charter (graphic_charter/04_Tokens_dev/tokens.css: `--ltdd-noir-minuit`, `--ltdd-blanc-cadran`,
// `--ltdd-jaune-soleil`). An image is not styled by CSS, and the tokens file lies outside the application: the three
// values are repeated here, once.
const CHARTER = { black: "#0B0B0C", white: "#F5F3EE", yellow: "#FCD116" } as const;
const PHOTO_WIDTH = 630;
const CORNER = 150;
const NAME_MAX = 46;
const CACHE_LIMIT = 200;
const RATE_WINDOW_MS = 10 * 60_000;
const MAX_PARALLEL_CARDS = 3;

// A card costs a database read, a photo crop and a render: generating them is limited per visitor and for the whole
// application. A card already made is served without either limit.
const rateLimiter = new RateLimiter(positiveIntegerSetting(process.env.SHARE_CARD_RATE_LIMIT, 30), RATE_WINDOW_MS);
const concurrency = new ConcurrencyLimiter(MAX_PARALLEL_CARDS);
const GLOBAL_KEY = "share-card";

// Cards made, by address and version (the version changes with the name, the price or the photo): the newest ones are kept.
const made = new Map<string, Uint8Array>();
function remember(key: string, card: Uint8Array): void {
  made.delete(key);
  made.set(key, card);
  if (made.size > CACHE_LIMIT) made.delete(made.keys().next().value as string);
}

// Files next to this adapter; `outputFileTracingIncludes` (next.config.ts) carries them into the deployment.
const ASSETS = join(process.cwd(), "src", "modules", "seo", "adapters", "in", "next", "share-card-assets");
const load = async (name: string): Promise<ArrayBuffer> => {
  const bytes = await readFile(join(ASSETS, name));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};
let assets: Promise<{ anton: ArrayBuffer; montserrat: ArrayBuffer; logo: string }> | null = null;
function loadAssets() {
  assets ??= Promise.all([
    load("Anton-Regular.ttf"),
    load("Montserrat-Black.woff"),
    load("logo-blanc.png"),
  ]).then(([anton, montserrat, logo]) => ({ anton, montserrat, logo: `data:image/png;base64,${Buffer.from(logo).toString("base64")}` }));
  return assets;
}

// The price as the storefront shows it, with plain spaces: the thin no-break space is not in every font.
const cardPrice = (amount: number) => formatPrice(fcfa(amount)).replace(/[  ]/g, " ");

async function photoOf(mediaId: string | undefined): Promise<string | null> {
  if (!mediaId) return null;
  const photo = await seo.shareCardPhoto(mediaId, { width: PHOTO_WIDTH, height: SHARE_CARD_SIZE.height });
  return photo ? `data:image/jpeg;base64,${Buffer.from(photo.bytes).toString("base64")}` : null;
}

// What a card draws: the eyebrow (kind of content, may be empty), the name, the yellow line (displayed price or
// campaign badge, may be empty) and the photo.
type CardDrawing = { eyebrow: string; title: string; highlight: string; photoId: string | undefined };

async function renderCard(card: CardDrawing): Promise<Uint8Array> {
  const [{ anton, montserrat, logo }, photo] = await Promise.all([loadAssets(), photoOf(card.photoId)]);
  const image = new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: CHARTER.black, color: CHARTER.white, position: "relative" }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered by satori, not by the browser
          <img src={photo} alt="" width={PHOTO_WIDTH} height={SHARE_CARD_SIZE.height} style={{ objectFit: "cover" }} />
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: 56 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered by satori, not by the browser */}
          <img src={logo} alt="" width={156} height={103} />
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {card.eyebrow ? <div style={{ fontFamily: "Montserrat", fontSize: 28, letterSpacing: 4, textTransform: "uppercase", color: CHARTER.yellow }}>{card.eyebrow}</div> : null}
            <div style={{ fontFamily: "Anton", fontSize: photo ? 68 : 92, lineHeight: 1.05, textTransform: "uppercase" }}>{splitCardName(card.title, NAME_MAX)}</div>
            {card.highlight ? <div style={{ fontFamily: "Montserrat", fontSize: 56, color: CHARTER.yellow }}>{card.highlight}</div> : null}
          </div>
        </div>
        <div style={{ position: "absolute", top: 0, right: 0, width: 0, height: 0, borderTop: `${CORNER}px solid ${CHARTER.yellow}`, borderLeft: `${CORNER}px solid transparent` }} />
      </div>
    ),
    {
      ...SHARE_CARD_SIZE,
      fonts: [
        { name: "Anton", data: anton, weight: 400, style: "normal" },
        { name: "Montserrat", data: montserrat, weight: 900, style: "normal" },
      ],
    },
  );
  return new Uint8Array(await image.arrayBuffer());
}

const png = (card: Uint8Array, cache: string) => new Response(card as BodyInit, { headers: { "Content-Type": "image/png", "Content-Length": String(card.length), "Cache-Control": cache, "X-Content-Type-Options": "nosniff" } });

// The version asked must be the one of the current card: any other value is sent to the current address, so only a real
// version is ever cached for long. A card already made is served at once; a new one goes through both limits.
const PRODUCT_CARD_CACHE = "public, max-age=31536000, immutable";
// A content card follows a slug that can be given to another content later: kept a day, not a year.
const CONTENT_CARD_CACHE = "public, max-age=86400";

async function versionedCardResponse(canonical: string, requestedVersion: string | null, drawing: CardDrawing, cacheControl: string): Promise<Response> {
  const version = new URL(canonical, "http://localhost").searchParams.get("v");
  if (requestedVersion !== version) return new Response(null, { status: 307, headers: { Location: canonical, "Cache-Control": "public, max-age=60" } });

  const cached = made.get(canonical);
  if (cached) return png(cached, cacheControl);

  const { ip } = await readRequestContext();
  if (!rateLimiter.allow(ip ?? "unknown")) return new Response(null, { status: 429, headers: { "Retry-After": String(RATE_WINDOW_MS / 1000) } });
  const outcome = await concurrency.run(GLOBAL_KEY, () => renderCard(drawing));
  if (!outcome.ran) return new Response(null, { status: 503, headers: { "Retry-After": "5" } });

  remember(canonical, outcome.value);
  return png(outcome.value, cacheControl);
}

// GET /partage/produit/<slug>?v=<version>: the card shared when the product has no share image of its own (docs/front-office/08 §4):
// black background, photo, name, displayed price (computed by the server), logo and the yellow corner.
export async function productShareCardResponse(slug: string, requestedVersion: string | null): Promise<Response> {
  const product = await storefront.catalog.product(slug);
  if (!product) return new Response(null, { status: 404 });
  return versionedCardResponse(productShareCardPath(product), requestedVersion, {
    eyebrow: "",
    title: product.name,
    highlight: cardPrice(product.price.displayPrice),
    photoId: product.colors[0]?.images[0]?.id,
  }, PRODUCT_CARD_CACHE);
}

type ContentSource = { title: string; highlight?: string; photoId: string | null };

// The public content behind a card address, as the storefront shows it: only what is published (an active campaign).
async function contentSource(kind: ShareCardKind, key: string): Promise<ContentSource | null> {
  switch (kind) {
    case "category": {
      const [typeSlug, slug, ...rest] = key.split("/");
      if (!typeSlug || !slug || rest.length > 0) return null;
      const found = await storefront.catalog.categoryBySlugs(typeSlug, slug);
      return found ? { title: found.record.name, photoId: found.record.bannerId ?? found.record.imageId } : null;
    }
    case "series": {
      const found = await storefront.catalog.seriesBySlug(key);
      return found ? { title: found.record.name, photoId: found.record.visualId } : null;
    }
    case "brand": {
      const found = await storefront.catalog.brandBySlug(key);
      return found ? { title: found.record.name, photoId: found.record.bannerId } : null;
    }
    case "page": {
      const page = await pages.published.bySlug(key);
      return page ? { title: page.title, photoId: page.bannerId } : null;
    }
    case "campaign": {
      const campaign = await campaigns.showcase.activeBySlug(key);
      return campaign ? { title: campaign.name, highlight: campaign.badgeLabel, photoId: campaign.bannerId } : null;
    }
  }
}

async function shareCardContent(kind: ShareCardKind, key: string): Promise<ShareCardContent | null> {
  const source = await contentSource(kind, key);
  if (!source) return null;
  const [photo] = source.photoId ? await storefront.media.viewsOf([source.photoId]) : [];
  return { kind, key, title: source.title, highlight: source.highlight ?? "", photo: photo ? { id: photo.id, revision: photo.revision } : null };
}

// og:image of a category, a series, a brand, a page or a campaign that has no share image of its own (decision of
// 17 Dec 2026): the address of its generated card, versioned like the product card.
export async function generatedShareCardPath(kind: ShareCardKind, key: string): Promise<string | null> {
  const content = await shareCardContent(kind, key);
  return content ? contentShareCardPath(content) : null;
}

// GET /partage/<categorie|serie|marque|page|soldes>/<key>?v=<version>: the card of that content, same hardening as the
// product card (versioned address, long cache, limits per visitor and for the whole application).
export async function contentShareCardResponse(kind: ShareCardKind, key: string, requestedVersion: string | null): Promise<Response> {
  const content = await shareCardContent(kind, key);
  if (!content) return new Response(null, { status: 404 });
  return versionedCardResponse(contentShareCardPath(content), requestedVersion, {
    eyebrow: getMessages().seo.shareCard.kinds[kind],
    title: content.title,
    highlight: content.highlight,
    photoId: content.photo?.id,
  }, CONTENT_CARD_CACHE);
}
