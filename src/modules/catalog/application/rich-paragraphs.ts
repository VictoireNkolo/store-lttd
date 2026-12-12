type RichNode = { type?: string; text?: string; content?: RichNode[] };

function textOf(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(textOf).join("");
}

// Paragraphs of a rich text document (Tiptap JSON), as plain text for the storefront.
export function paragraphsOf(document: unknown): string[] {
  if (typeof document !== "object" || document === null) return [];
  const root = document as RichNode;
  const blocks = root.type === "doc" ? (root.content ?? []) : [root];
  return blocks.map(textOf).map((text) => text.trim()).filter(Boolean);
}
