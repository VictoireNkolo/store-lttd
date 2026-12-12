import { createHash } from "node:crypto";

// Identifier of a media imported by the media seeder (same derivation as prisma/seed/media.ts): lets the other
// seeders link their contents to the images of the mock-up without reading the media table.
export const seededMediaId = (maquettePath: string): string => `seed-${createHash("sha1").update(`maquette/${maquettePath}`).digest("hex").slice(0, 20)}`;

export const PROVISIONAL_TEXT = "Texte à rédiger : contenu provisoire.";

export function paragraphs(text: string): { type: "doc"; content: unknown[] } {
  const parts = text.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  return { type: "doc", content: parts.map((part) => ({ type: "paragraph", content: [{ type: "text", text: part }] })) };
}
