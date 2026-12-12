// Plain text ↔ rich text document (Tiptap JSON). The Tiptap editor itself comes with the content
// pages (backlog, lot 12); until then descriptions are edited as paragraphs of plain text.
type RichNode = { type: string; text?: string; content?: RichNode[] };

export function textToRichDoc(text: string): RichNode {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  return { type: "doc", content: paragraphs.map((paragraph) => ({ type: "paragraph", content: [{ type: "text", text: paragraph }] })) };
}

export function richDocToText(doc: unknown): string {
  if (!doc || typeof doc !== "object") return "";
  const node = doc as RichNode;
  if (node.type === "text") return node.text ?? "";
  const children = (node.content ?? []).map(richDocToText);
  return node.type === "doc" ? children.join("\n\n") : children.join("");
}
