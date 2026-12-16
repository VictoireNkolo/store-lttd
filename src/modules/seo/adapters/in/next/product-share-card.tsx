import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { seo, storefront } from "@/composition-root";
import { readRequestContext } from "@/shared/http/request-context";
import { ConcurrencyLimiter, positiveIntegerSetting, RateLimiter } from "@/shared/http/rate-limiter";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { productShareCardPath, SHARE_CARD_SIZE, splitCardName } from "../../../application/share-card";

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

// Cards made, by slug and version (the version changes with the name, the price or the photo): the newest ones are kept.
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

type Product = NonNullable<Awaited<ReturnType<typeof storefront.catalog.product>>>;

async function renderCard(product: Product): Promise<Uint8Array> {
  const [{ anton, montserrat, logo }, photo] = await Promise.all([loadAssets(), photoOf(product.colors[0]?.images[0]?.id)]);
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
            <div style={{ fontFamily: "Anton", fontSize: photo ? 68 : 92, lineHeight: 1.05, textTransform: "uppercase" }}>{splitCardName(product.name, NAME_MAX)}</div>
            <div style={{ fontFamily: "Montserrat", fontSize: 56, color: CHARTER.yellow }}>{cardPrice(product.price.displayPrice)}</div>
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

// GET /partage/produit/<slug>?v=<version>: the card shared when the product has no share image of its own (docs/front-office/08 §4):
// black background, photo, name, displayed price (computed by the server), logo and the yellow corner. The version is the one
// of the current card: any other value is sent to the current address, so only a real version is ever cached for long.
export async function productShareCardResponse(slug: string, requestedVersion: string | null): Promise<Response> {
  const product = await storefront.catalog.product(slug);
  if (!product) return new Response(null, { status: 404 });

  const canonical = productShareCardPath(product);
  const version = new URL(canonical, "http://localhost").searchParams.get("v");
  if (requestedVersion !== version) return new Response(null, { status: 307, headers: { Location: canonical, "Cache-Control": "public, max-age=60" } });

  const key = `${slug}:${version}`;
  const cached = made.get(key);
  if (cached) return png(cached, "public, max-age=31536000, immutable");

  const { ip } = await readRequestContext();
  if (!rateLimiter.allow(ip ?? "unknown")) return new Response(null, { status: 429, headers: { "Retry-After": String(RATE_WINDOW_MS / 1000) } });
  const outcome = await concurrency.run(GLOBAL_KEY, () => renderCard(product));
  if (!outcome.ran) return new Response(null, { status: 503, headers: { "Retry-After": "5" } });

  remember(key, outcome.value);
  return png(outcome.value, "public, max-age=31536000, immutable");
}
