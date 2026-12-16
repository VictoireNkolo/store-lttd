// Public port of the media module: a picture cropped to an exact size around its focal point, as a JPEG
// (publication visuals of the social module, docs/back-office/08 §3). Null: unknown media or not a raster image.
export interface MediaVisuals {
  // The same crop, made from the generated 1200 px file instead of the original: light enough for a public, repeated
  // request (the share card), where the original of a large photo would not be.
  renderFromDerivative(mediaId: string, size: { width: number; height: number }): Promise<{ bytes: Uint8Array } | null>;
  render(mediaId: string, size: { width: number; height: number }): Promise<{ bytes: Uint8Array; fileName: string } | null>;
}
