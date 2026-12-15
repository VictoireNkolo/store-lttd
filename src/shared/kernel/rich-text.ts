// Rich text of the administrable contents (page blocks, ambassador and reward presentations).
// The editor (Tiptap) sends a JSON document; the server keeps only an allow-list of nodes, marks and link targets
// (security skill) and renders the HTML itself, so no stored markup is ever trusted.

export type RichMark = { type: "bold" } | { type: "italic" } | { type: "link"; href: string };
export type RichNode = { type: string; text?: string; level?: number; marks?: RichMark[]; content?: RichNode[] };
export type RichDoc = { type: "doc"; content: RichNode[] };

export const EMPTY_RICH_DOC: RichDoc = { type: "doc", content: [] };

const BLOCK_NODES = new Set(["paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote"]);
const MAX_DEPTH = 8;

type Raw = { type?: unknown; text?: unknown; attrs?: { level?: unknown; href?: unknown }; marks?: unknown; content?: unknown };

const PROBE_ORIGIN = "https://site.invalid";

function staysOnSite(path: string): boolean {
  try {
    return new URL(path, PROBE_ORIGIN).origin === PROBE_ORIGIN;
  } catch {
    return false;
  }
}

// Only absolute http(s), mailto, tel links and site-relative paths: never `javascript:` or `data:`.
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  // A backslash, even encoded, is read as "/" by browsers: "/\evil.example" would leave the site.
  if (href.length === 0 || href.length > 2000 || /[\u0000-\u001f\s\\]|%5c/i.test(href)) return null;
  if (href.startsWith("/")) return staysOnSite(href) ? href : null;
  return /^(https?:\/\/|mailto:|tel:)/i.test(href) ? href : null;
}

function sanitizeMarks(raw: unknown): RichMark[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const marks: RichMark[] = [];
  for (const candidate of raw as Raw[]) {
    if (candidate?.type === "bold") marks.push({ type: "bold" });
    else if (candidate?.type === "italic") marks.push({ type: "italic" });
    else if (candidate?.type === "link") {
      const href = safeHref(candidate.attrs?.href);
      if (href) marks.push({ type: "link", href });
    }
  }
  return marks.length > 0 ? marks : undefined;
}

function sanitizeChildren(raw: unknown, depth: number): RichNode[] {
  if (!Array.isArray(raw) || depth > MAX_DEPTH) return [];
  return raw.flatMap((child) => sanitizeNode(child, depth + 1));
}

// A node outside the allow-list disappears but its text stays (an unknown wrapper is unwrapped).
function sanitizeNode(raw: unknown, depth: number): RichNode[] {
  if (!raw || typeof raw !== "object") return [];
  const node = raw as Raw;
  if (node.type === "text") {
    if (typeof node.text !== "string" || node.text === "") return [];
    const marks = sanitizeMarks(node.marks);
    return [{ type: "text", text: node.text, ...(marks ? { marks } : {}) }];
  }
  if (node.type === "hardBreak") return [{ type: "hardBreak" }];
  const children = sanitizeChildren(node.content, depth);
  if (typeof node.type !== "string" || !BLOCK_NODES.has(node.type)) {
    return children.length > 0 && children.every((child) => child.type === "text") ? [{ type: "paragraph", content: children }] : children;
  }
  if (node.type === "heading") return [{ type: "heading", level: node.attrs?.level === 3 ? 3 : 2, content: children }];
  return [{ type: node.type, content: children }];
}

export function sanitizeRichDoc(raw: unknown): RichDoc {
  if (!raw || typeof raw !== "object" || (raw as Raw).type !== "doc") return EMPTY_RICH_DOC;
  return { type: "doc", content: sanitizeChildren((raw as Raw).content, 0) };
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderText(node: RichNode): string {
  let html = escapeHtml(node.text ?? "");
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") html = `<strong>${html}</strong>`;
    else if (mark.type === "italic") html = `<em>${html}</em>`;
    else {
      const external = /^https?:\/\//i.test(mark.href);
      html = `<a href="${escapeHtml(mark.href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${html}</a>`;
    }
  }
  return html;
}

const TAGS: Record<string, string> = { paragraph: "p", bulletList: "ul", orderedList: "ol", listItem: "li", blockquote: "blockquote" };

function renderNode(node: RichNode): string {
  if (node.type === "text") return renderText(node);
  if (node.type === "hardBreak") return "<br>";
  const inner = (node.content ?? []).map(renderNode).join("");
  const tag = node.type === "heading" ? `h${node.level === 3 ? 3 : 2}` : TAGS[node.type];
  return tag ? `<${tag}>${inner}</${tag}>` : inner;
}

// Input must come from `sanitizeRichDoc`.
export function richDocToHtml(doc: RichDoc): string {
  return doc.content.map(renderNode).join("");
}

function nodeText(node: RichNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  return (node.content ?? []).map(nodeText).join("");
}

export function richDocToText(doc: RichDoc): string {
  return doc.content.map(nodeText).join("\n\n");
}

export function isRichDocEmpty(doc: RichDoc): boolean {
  return richDocToText(doc).trim() === "";
}
