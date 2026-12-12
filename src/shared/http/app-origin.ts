// Public origin of the site (no trailing slash), for absolute addresses in structured data and share cards.
export function appOrigin(): string {
  return new URL(process.env.APP_URL ?? "http://localhost:3000").origin;
}
