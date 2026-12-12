import type { MediaKind } from "./media";

export type DetectedFile = { mime: string; extension: string; kind: MediaKind };

const JPEG: DetectedFile = { mime: "image/jpeg", extension: "jpg", kind: "image" };
const PNG: DetectedFile = { mime: "image/png", extension: "png", kind: "image" };
const WEBP: DetectedFile = { mime: "image/webp", extension: "webp", kind: "image" };
const PDF: DetectedFile = { mime: "application/pdf", extension: "pdf", kind: "pdf" };
const SVG: DetectedFile = { mime: "image/svg+xml", extension: "svg", kind: "svg" };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SVG_HEAD = /^(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/;

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

const ascii = (text: string) => [...text].map((character) => character.charCodeAt(0));

// The type is read from the file content (magic bytes): the extension and the declared MIME type are never trusted.
export function detectFileType(bytes: Uint8Array): DetectedFile | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return JPEG;
  if (startsWith(bytes, PNG_SIGNATURE)) return PNG;
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return WEBP;
  if (startsWith(bytes, ascii("%PDF-"))) return PDF;

  const head = new TextDecoder("utf-8").decode(bytes.subarray(0, 4096)).replace(/^﻿/, "").trimStart();
  return SVG_HEAD.test(head) ? SVG : null;
}
