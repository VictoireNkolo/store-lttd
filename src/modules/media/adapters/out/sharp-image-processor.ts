import sharp, { type Sharp } from "sharp";
import { UnreadableMedia } from "../../application/media-errors";
import { cropWindow } from "../../application/media-files";
import type { PixelArea } from "../../application/crop-area";
import type { FocalPoint } from "../../application/media";
import type { ImageProcessor, RenderedImage } from "../../ports/image-processor";

// A 5 MB file can still decode to a huge picture: the pixel count is capped before decoding.
const MAX_INPUT_PIXELS = 40_000_000;
const WEBP_QUALITY = 82;
const JPEG_QUALITY = 88;

const open = (bytes: Uint8Array) => sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" });

const oriented = (bytes: Uint8Array, area?: PixelArea | null): Sharp => (area ? open(bytes).rotate().extract(area) : open(bytes).rotate());

async function readable<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch {
    throw new UnreadableMedia();
  }
}

export class SharpImageProcessor implements ImageProcessor {
  async inspect(bytes: Uint8Array): Promise<{ width: number; height: number }> {
    return readable(async () => {
      const { width, height, orientation } = await open(bytes).metadata();
      if (!width || !height) throw new UnreadableMedia();
      // EXIF orientations 5 to 8 are rotated by a quarter turn when displayed.
      return orientation !== undefined && orientation >= 5 ? { width: height, height: width } : { width, height };
    });
  }

  // rotate() then extract(): the area is taken on the oriented picture, in the same pipeline as the resize.
  async resizeToWebp(bytes: Uint8Array, width: number, area?: PixelArea | null): Promise<RenderedImage> {
    return readable(async () => {
      const { data, info } = await oriented(bytes, area).resize({ width, withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer({ resolveWithObject: true });
      return { bytes: new Uint8Array(data), width: info.width, height: info.height };
    });
  }

  coverToWebp(bytes: Uint8Array, size: { width: number; height: number }, focal: FocalPoint, area?: PixelArea | null): Promise<RenderedImage> {
    return this.cover(bytes, size, focal, area, (image) => image.webp({ quality: WEBP_QUALITY }));
  }

  coverToJpeg(bytes: Uint8Array, size: { width: number; height: number }, focal: FocalPoint, area?: PixelArea | null): Promise<RenderedImage> {
    return this.cover(bytes, size, focal, area, (image) => image.flatten({ background: "#ffffff" }).jpeg({ quality: JPEG_QUALITY }));
  }

  private cover(bytes: Uint8Array, size: { width: number; height: number }, focal: FocalPoint, area: PixelArea | null | undefined, encode: (image: Sharp) => Sharp): Promise<RenderedImage> {
    return readable(async () => {
      const source = await oriented(bytes, area).toBuffer({ resolveWithObject: true });
      const window = cropWindow({ width: source.info.width, height: source.info.height }, size, focal);
      const cropped = sharp(source.data)
        .resize({ width: window.resizeWidth, height: window.resizeHeight, fit: "fill" })
        .extract({ left: window.left, top: window.top, width: size.width, height: size.height });
      const { data, info } = await encode(cropped).toBuffer({ resolveWithObject: true });
      return { bytes: new Uint8Array(data), width: info.width, height: info.height };
    });
  }
}
