// Manual rectangle crop of an image (decision of 17 Dec 2026). The area is kept in ten-thousandths of the original's
// width and height (after EXIF orientation): it does not depend on the size of the preview the team draws it on.
export const CROP_SCALE = 10_000;
// The smallest side of an area, in ten-thousandths (2 %).
export const MIN_CROP_SIDE = 200;

export type CropArea = { left: number; top: number; width: number; height: number };
export type PixelArea = CropArea;
export type CropCorner = "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function isValidCropArea(area: CropArea): boolean {
  const values = [area.left, area.top, area.width, area.height];
  if (!values.every(Number.isInteger)) return false;
  if (area.left < 0 || area.top < 0 || area.width < 1 || area.height < 1) return false;
  return area.left + area.width <= CROP_SCALE && area.top + area.height <= CROP_SCALE;
}

export function sameCrop(a: CropArea | null, b: CropArea | null): boolean {
  if (a === null || b === null) return a === b;
  return a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
}

// Pixels of the original, at least one, always inside it.
export function cropPixels(area: CropArea, source: { width: number; height: number }): PixelArea {
  const left = clamp(Math.round((area.left * source.width) / CROP_SCALE), 0, source.width - 1);
  const top = clamp(Math.round((area.top * source.height) / CROP_SCALE), 0, source.height - 1);
  const width = clamp(Math.round((area.width * source.width) / CROP_SCALE), 1, source.width - left);
  const height = clamp(Math.round((area.height * source.height) / CROP_SCALE), 1, source.height - top);
  return { left, top, width, height };
}

export function moveArea(area: CropArea, dx: number, dy: number): CropArea {
  return {
    ...area,
    left: Math.round(clamp(area.left + dx, 0, CROP_SCALE - area.width)),
    top: Math.round(clamp(area.top + dy, 0, CROP_SCALE - area.height)),
  };
}

// `ratio`: width / height in pixels of the original (null: free); `sourceAspect`: width / height of the original.
// The corner opposite to the dragged one stays in place.
export function resizeArea(area: CropArea, corner: CropCorner, dx: number, dy: number, ratio: number | null, sourceAspect: number): CropArea {
  const towardsRight = corner === "topRight" || corner === "bottomRight";
  const towardsBottom = corner === "bottomLeft" || corner === "bottomRight";
  const anchorX = towardsRight ? area.left : area.left + area.width;
  const anchorY = towardsBottom ? area.top : area.top + area.height;
  const roomX = towardsRight ? CROP_SCALE - anchorX : anchorX;
  const roomY = towardsBottom ? CROP_SCALE - anchorY : anchorY;

  let width = clamp(area.width + (towardsRight ? dx : -dx), MIN_CROP_SIDE, roomX);
  let height = clamp(area.height + (towardsBottom ? dy : -dy), MIN_CROP_SIDE, roomY);
  if (ratio !== null) {
    const fraction = ratio / sourceAspect;
    width = Math.max(Math.min(width, roomY * fraction), MIN_CROP_SIDE);
    height = width / fraction;
  }
  width = Math.round(width);
  height = Math.round(height);
  return { left: towardsRight ? anchorX : anchorX - width, top: towardsBottom ? anchorY : anchorY - height, width, height };
}

// A value typed in a field of the crop form (ten-thousandths): the area stays inside the picture and keeps its ratio.
export function editArea(area: CropArea, field: keyof CropArea, value: number, ratio: number | null, sourceAspect: number): CropArea {
  const typed = Math.round(clamp(Number.isFinite(value) ? value : 0, 0, CROP_SCALE));
  if (field === "left" || field === "top") return moveArea({ ...area, [field]: typed }, 0, 0);

  const next = { ...area, [field]: Math.max(MIN_CROP_SIDE, typed) };
  const roomX = CROP_SCALE - next.left;
  const roomY = CROP_SCALE - next.top;
  if (ratio === null) return { ...next, width: Math.min(next.width, roomX), height: Math.min(next.height, roomY) };

  const fraction = ratio / sourceAspect;
  if (field === "width") next.height = next.width / fraction;
  else next.width = next.height * fraction;
  const factor = Math.min(1, roomX / next.width, roomY / next.height);
  return { ...next, width: Math.round(next.width * factor), height: Math.round(next.height * factor) };
}

// Proportions offered when cropping (width / height in pixels; null: free), and the one imposed by the usage of a folder.
export const CROP_RATIOS = { free: null, product: 4 / 5, square: 1, banner: 16 / 9, share: 1200 / 630 } as const;
export type CropRatioKey = keyof typeof CROP_RATIOS;

export function defaultCropRatio(folder: string): CropRatioKey {
  return folder === "products" ? "product" : "free";
}

// The offered proportions a saved area has (within 1 %), so that editing it again keeps them; null when none.
export function ratioOf(area: CropArea, sourceAspect: number): CropRatioKey | null {
  const pixels = (area.width / area.height) * sourceAspect;
  const found = (Object.keys(CROP_RATIOS) as CropRatioKey[]).find((key) => {
    const ratio = CROP_RATIOS[key];
    return ratio !== null && Math.abs(pixels / ratio - 1) < 0.01;
  });
  return found ?? null;
}

// The largest area of the ratio inside `area`, around its centre: what a ratio imposed by the usage starts from.
export function fitRatio(area: CropArea, ratio: number, sourceAspect: number): CropArea {
  const fraction = ratio / sourceAspect;
  const wide = area.width / area.height > fraction;
  const width = Math.round(wide ? area.height * fraction : area.width);
  const height = Math.round(wide ? area.height : area.width / fraction);
  return { left: Math.round(area.left + (area.width - width) / 2), top: Math.round(area.top + (area.height - height) / 2), width, height };
}

// A percentage typed in the crop form ("12,5" or "12.5"), in ten-thousandths; null while the field is empty or unreadable.
export function parseTypedPercent(typed: string): number | null {
  const trimmed = typed.trim().replace(",", ".");
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value * 100 : null;
}

// The area in percentages, rounded to the hundredth, into the template of its announcement ({left}, {top}, {width}, {height}).
export function formatAreaStatus(template: string, area: CropArea): string {
  const asPercent = (value: number) => String(Math.round(value) / 100);
  return template.replace("{left}", asPercent(area.left)).replace("{top}", asPercent(area.top)).replace("{width}", asPercent(area.width)).replace("{height}", asPercent(area.height));
}
