// Public port of the media module: a picture cropped to an exact size around its focal point, as a JPEG
// (publication visuals of the social module, docs/back-office/08 §3). Null: unknown media or not a raster image.
export interface MediaVisuals {
  render(mediaId: string, size: { width: number; height: number }): Promise<{ bytes: Uint8Array; fileName: string } | null>;
}
