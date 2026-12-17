import type { PixelArea } from "../application/crop-area";
import type { FocalPoint } from "../application/media";

export type RenderedImage = { bytes: Uint8Array; width: number; height: number };

// Right-hand port: raster image processing (sharp). The sizes and the crop rules live in the application layer.
export interface ImageProcessor {
  // Dimensions after EXIF orientation; throws UnreadableMedia when the file is not a decodable image.
  inspect(bytes: Uint8Array): Promise<{ width: number; height: number }>;
  // `area`: the manual crop, in pixels of the oriented picture; every rendering starts from it, in one pipeline.
  // WebP, width capped to the requested one (never enlarged), metadata stripped.
  resizeToWebp(bytes: Uint8Array, width: number, area?: PixelArea | null): Promise<RenderedImage>;
  // WebP of exactly width × height: the source is resized to cover it, then cropped around the focal point.
  coverToWebp(bytes: Uint8Array, size: { width: number; height: number }, focal: FocalPoint, area?: PixelArea | null): Promise<RenderedImage>;
  // Same crop as a JPEG: the networks do not all accept WebP (downloadable publication visuals).
  coverToJpeg(bytes: Uint8Array, size: { width: number; height: number }, focal: FocalPoint, area?: PixelArea | null): Promise<RenderedImage>;
}
