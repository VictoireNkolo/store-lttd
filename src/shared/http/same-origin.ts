// A cross-site form or script must not be able to post to our public endpoints: writes need a same-origin Origin header.
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const allowed = new Set([request.headers.get("host"), new URL(process.env.APP_URL ?? "http://localhost:3000").host]);
    return allowed.has(new URL(origin).host);
  } catch {
    return false;
  }
}
