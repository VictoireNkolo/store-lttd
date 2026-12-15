import { createHmac, timingSafeEqual } from "node:crypto";

// Signed preview link of an unpublished item (BO-03.5): valid 15 minutes, for one item, and only readable by the
// server that signed it. The key is derived from the application secret, so no extra secret is needed.
export const PREVIEW_TTL_MS = 15 * 60_000;

export type PreviewSubject = { kind: string; id: string };

const SEPARATOR = ".";
const KEY_LABEL = "ltdd:preview-token:v1";

function derivedKey(secret: string): Buffer {
  return createHmac("sha256", secret).update(KEY_LABEL).digest();
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", derivedKey(secret)).update(payload).digest("base64url");
}

export function signPreviewToken(subject: PreviewSubject, secret: string, now: Date): string {
  const payload = Buffer.from(JSON.stringify({ k: subject.kind, i: subject.id, e: now.getTime() + PREVIEW_TTL_MS })).toString("base64url");
  return `${payload}${SEPARATOR}${signature(payload, secret)}`;
}

// The subject the token was signed for, or null: forged, altered, expired or malformed.
export function verifyPreviewToken(token: string, secret: string, now: Date): PreviewSubject | null {
  const [payload, given, ...rest] = token.split(SEPARATOR);
  if (!payload || !given || rest.length > 0) return null;

  const expected = Buffer.from(signature(payload, secret));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const { k, i, e } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { k?: unknown; i?: unknown; e?: unknown };
    if (typeof k !== "string" || typeof i !== "string" || typeof e !== "number") return null;
    return e > now.getTime() ? { kind: k, id: i } : null;
  } catch {
    return null;
  }
}
