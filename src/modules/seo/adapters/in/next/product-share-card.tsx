import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { seo, storefront } from "@/composition-root";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { SHARE_CARD_SIZE, splitCardName } from "../../../application/share-card";

// Colors and fonts of the charter (graphic_charter/04_Tokens_dev/tokens.css, `--ltdd-noir-minuit`, `--ltdd-blanc-cadran`,
// `--ltdd-jaune-soleil`). An image is not styled by CSS: the same values are repeated here, once.
const CHARTER = { black: "#0B0B0C", white: "#F5F3EE", yellow: "#FCD116" } as const;
const PHOTO_WIDTH = 630;
const CORNER = 150;
const NAME_MAX = 46;

const assetsDirectory = join(process.cwd(), "assets");
const readAsset = (...path: string[]) => readFile(join(assetsDirectory, ...path));
// satori reads the font through `.buffer`: a pooled Buffer would hand it the whole pool, not the file.
const toArrayBuffer = (file: Buffer): ArrayBuffer => file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;

// Read once per process: three small files.
let assets: Promise<{ anton: ArrayBuffer; montserrat: ArrayBuffer; logo: string }> | null = null;
function loadAssets() {
  assets ??= Promise.all([readAsset("fonts", "Anton-Regular.ttf"), readAsset("fonts", "Montserrat-Black.woff"), readAsset("share-card", "logo-blanc.png")]).then(([anton, montserrat, logo]) => ({
    anton: toArrayBuffer(anton),
    montserrat: toArrayBuffer(montserrat),
    logo: `data:image/png;base64,${logo.toString("base64")}`,
  }));
  return assets;
}

// The price as the storefront shows it, with plain spaces: the thin no-break space is not in every font.
const cardPrice = (amount: number) => formatPrice(fcfa(amount)).replace(/[  ]/g, " ");

async function photoOf(mediaId: string | undefined): Promise<string | null> {
  if (!mediaId) return null;
  const photo = await seo.shareCardPhoto(mediaId, { width: PHOTO_WIDTH, height: SHARE_CARD_SIZE.height });
  return photo ? `data:image/jpeg;base64,${Buffer.from(photo.bytes).toString("base64")}` : null;
}

// GET /partage/produit/<slug>: the card shared when the product has no share image of its own (docs/front-office/08 §4):
// black background, photo, name, displayed price (computed by the server), logo and the yellow corner.
export async function productShareCardResponse(slug: string, versioned: boolean): Promise<Response> {
  const product = await storefront.catalog.product(slug);
  if (!product) return new Response(null, { status: 404 });

  const [{ anton, montserrat, logo }, photo] = await Promise.all([loadAssets(), photoOf(product.colors[0]?.images[0]?.id)]);
  const response = new ImageResponse(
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
  // The address carries a version of what the card shows: a versioned card never changes, an unversioned one is kept briefly.
  response.headers.set("Cache-Control", versioned ? "public, max-age=31536000, immutable" : "public, max-age=300");
  return response;
}
