import { isRichDocEmpty, sanitizeRichDoc, type RichDoc } from "@/shared/kernel/rich-text";
import { InvalidSizeGuide } from "./catalog-errors";
import type { SizeGuide } from "./storefront-types";

export type { SizeGuide };

// Trims the table typed in the admin and drops its blank rows; a table without rows is no guide at all.
export function normalizeSizeGuide(guide: SizeGuide | null): SizeGuide | null {
  if (!guide) return null;
  const columns = guide.columns.map((column) => column.trim());
  const rows = guide.rows
    .map((row) => ({ label: row.label.trim(), values: row.values.map((value) => value.trim()) }))
    .filter((row) => row.label !== "" || row.values.some((value) => value !== ""));
  if (rows.length === 0) return null;
  if (columns.some((column) => column === "")) throw new InvalidSizeGuide();
  if (rows.some((row) => row.label === "" || row.values.length !== columns.length)) throw new InvalidSizeGuide();
  return { columns, rows };
}

// Stored JSON → guide; anything malformed is treated as no guide rather than breaking the modal.
export function parseSizeGuide(value: unknown): SizeGuide | null {
  if (typeof value !== "object" || value === null) return null;
  const { columns, rows } = value as Partial<SizeGuide>;
  if (!Array.isArray(columns) || !Array.isArray(rows)) return null;
  return { columns: columns.map(String), rows: rows.map((row) => ({ label: String(row.label), values: (row.values ?? []).map(String) })) };
}

// Free text of a guide ("Comment mesurer", "Taille unique"): sanitized like a product description; blank means none.
export function normalizeGuideText(raw: unknown): RichDoc | null {
  const doc = sanitizeRichDoc(raw);
  return isRichDocEmpty(doc) ? null : doc;
}
