import { UnsafeSvg } from "./media-errors";

// Allow-list sanitizer for uploaded SVG logos (CDC 16.8): anything not listed is removed, and a
// document that is malformed or declares entities is refused. Scripts, event handlers, foreign
// objects, external references and animations can therefore never reach a visitor.

const ALLOWED_ELEMENTS = new Set([
  "svg", "g", "defs", "symbol", "use", "title", "desc", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
  "text", "tspan", "linearGradient", "radialGradient", "stop", "clipPath", "mask", "pattern",
]);

const ALLOWED_ATTRIBUTES = new Set([
  "id", "class", "xmlns", "xmlns:xlink", "version", "viewBox", "preserveAspectRatio", "width", "height", "x", "y", "cx", "cy", "r", "rx", "ry",
  "x1", "y1", "x2", "y2", "d", "points", "transform", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-linecap",
  "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "stroke-opacity", "opacity", "clip-path", "clip-rule", "mask",
  "offset", "stop-color", "stop-opacity", "gradientUnits", "gradientTransform", "spreadMethod", "fx", "fy", "patternUnits", "patternTransform",
  "clipPathUnits", "maskUnits", "text-anchor", "font-family", "font-size", "font-weight", "font-style", "letter-spacing", "dx", "dy",
  "style", "href", "xlink:href",
]);

const MAX_DEPTH = 64;
const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|[^<]+|</g;
const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const UNKNOWN_ENTITY = /&(?!(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-fA-F]{1,6});)/;

function escapeText(text: string): string {
  return text.replace(/</g, "&lt;");
}

function escapeAttribute(value: string): string {
  return value.replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

// Entities and whitespace are removed before looking for a scheme: "java&#x09;script:" is still a script URL.
function normalizedForScan(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);?/g, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16) || 32))
    .replace(/&#(\d+);?/g, (_, decimal: string) => String.fromCodePoint(Number.parseInt(decimal, 10) || 32))
    .replace(/\\[0-9a-fA-F]{1,6}\s?/g, "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\s\u0000-\u001f]/g, "")
    .toLowerCase();
}

function isSafeValue(name: string, value: string): boolean {
  const scan = normalizedForScan(value);
  if (/(?:javascript|vbscript|data|file):|expression\(|@import|behavior:|-moz-binding/.test(scan)) return false;
  if ((name === "href" || name === "xlink:href") && !value.trim().startsWith("#")) return false;
  const urls = scan.match(/url\([^)]*\)?/g) ?? [];
  return urls.every((url) => /^url\(["']?#/.test(url));
}

function cleanAttributes(raw: string): string {
  const kept: string[] = [];
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const name = match[1] ?? "";
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    const permitted = ALLOWED_ATTRIBUTES.has(name) || /^data-[a-z0-9-]+$/.test(name);
    if (!permitted || /^on/i.test(name) || !isSafeValue(name, value)) continue;
    if (UNKNOWN_ENTITY.test(value)) throw new UnsafeSvg();
    kept.push(`${name}="${escapeAttribute(value)}"`);
  }
  return kept.length > 0 ? ` ${kept.join(" ")}` : "";
}

export function sanitizeSvg(source: string): string {
  const text = source.replace(/^﻿/, "");
  if (/<!ENTITY|<!DOCTYPE[^>]*\[/i.test(text)) throw new UnsafeSvg();

  const output: string[] = [];
  const stack: { name: string; kept: boolean }[] = [];
  let skippedDepth = 0;
  let rootSeen = false;

  for (const match of text.matchAll(TOKEN)) {
    const [token, closingName, openingName, rawAttributes, selfClosing] = match;
    if (token === "<") throw new UnsafeSvg();

    if (closingName !== undefined) {
      const open = stack.pop();
      if (!open || open.name !== closingName) throw new UnsafeSvg();
      if (open.kept) output.push(`</${closingName}>`);
      else skippedDepth -= 1;
    } else if (openingName !== undefined) {
      if (stack.length === 0) {
        if (rootSeen || openingName !== "svg") throw new UnsafeSvg();
        rootSeen = true;
      }
      const kept = skippedDepth === 0 && ALLOWED_ELEMENTS.has(openingName);
      if (kept) output.push(`<${openingName}${cleanAttributes(rawAttributes ?? "")}${selfClosing ? "/" : ""}>`);
      if (!selfClosing) {
        stack.push({ name: openingName, kept });
        if (!kept) skippedDepth += 1;
        if (stack.length > MAX_DEPTH) throw new UnsafeSvg();
      }
    } else if (!token.startsWith("<")) {
      if (UNKNOWN_ENTITY.test(token)) throw new UnsafeSvg();
      const insideKept = skippedDepth === 0 && stack.length > 0;
      if (insideKept) output.push(escapeText(token));
      else if (token.trim() !== "" && stack.length === 0) throw new UnsafeSvg();
    }
  }

  if (!rootSeen || stack.length > 0) throw new UnsafeSvg();
  return output.join("");
}

// Intrinsic size of a sanitized SVG, from its viewBox or its width and height; null when it declares none.
export function svgDimensions(svg: string): { width: number; height: number } | null {
  const root = /<svg\b([^>]*)>/.exec(svg)?.[1] ?? "";
  const attribute = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(root)?.[1];

  const box = attribute("viewBox")?.trim().split(/[\s,]+/);
  const fromBox = box?.length === 4 ? { width: Math.round(Number(box[2])), height: Math.round(Number(box[3])) } : null;
  if (fromBox && fromBox.width > 0 && fromBox.height > 0) return fromBox;

  const measure = (value: string | undefined) => (value && /^\d+(?:\.\d+)?(?:px)?$/.test(value) ? Math.round(Number.parseFloat(value)) : null);
  const width = measure(attribute("width"));
  const height = measure(attribute("height"));
  return width && height ? { width, height } : null;
}
