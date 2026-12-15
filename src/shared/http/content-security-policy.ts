// Content-Security-Policy of the site (docs/commun/05 §5). Built per request, because the scripts of Next.js carry
// a nonce: `'strict-dynamic'` then trusts the scripts they load, and an injected `<script>` has no nonce, so it is
// refused. Styles keep `'unsafe-inline'` (React `style` attributes, Tiptap, Next.js critical CSS): the risk of an
// injected style is far lower than that of a script, and it cannot run code.

// The only third-party content: the video of a content page, embedded after a click (docs/front-office/07 §1).
const VIDEO_FRAME_SOURCES = ["https://www.youtube-nocookie.com"];

export type CspOptions = {
  nonce: string;
  // `next dev` needs eval (React refresh) and a WebSocket (hot reload).
  development?: boolean;
  // Only when the site is served over HTTPS: otherwise the browser would upgrade requests that cannot succeed.
  upgradeInsecureRequests?: boolean;
};

export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

export function buildContentSecurityPolicy({ nonce, development = false, upgradeInsecureRequests = false }: CspOptions): string {
  const directives: string[] = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
    "media-src 'self'",
    `frame-src ${VIDEO_FRAME_SOURCES.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
  ];
  if (upgradeInsecureRequests) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}
