export type RawMediaReference = { id: string; kind: "banner" | "seoImage" | "block" };

const MAX_DEPTH = 12;

// Media identifiers found in stored page JSON (draft, published content, saved versions), read WITHOUT the current
// block schema: a content that no longer satisfies the schema (it changed since the content was saved) must still
// protect its media, otherwise the clean-up would delete files a restoration needs. Never throws.
export function collectMediaReferences(raw: unknown): RawMediaReference[] {
  const found: RawMediaReference[] = [];
  walk(raw, 0, found);
  return found;
}

function walk(value: unknown, depth: number, found: RawMediaReference[]): void {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) walk(item, depth + 1, found);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (key === "bannerId" && isId(nested)) found.push({ id: nested, kind: "banner" });
    else if (key === "seoImageId" && isId(nested)) found.push({ id: nested, kind: "seoImage" });
    else if (key === "imageId" && isId(nested)) found.push({ id: nested, kind: "block" });
    else if (key === "imageIds" && Array.isArray(nested)) found.push(...nested.filter(isId).map((id): RawMediaReference => ({ id, kind: "block" })));
    else walk(nested, depth + 1, found);
  }
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}
