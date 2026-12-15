import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

export const CRON_SECRET_MIN_LENGTH = 32;

export function cronSecretProblem(secret: string | undefined): "missing" | "tooShort" | null {
  if (!secret) return "missing";
  return secret.length < CRON_SECRET_MIN_LENGTH ? "tooShort" : null;
}

// Scheduled tasks are called with `Authorization: Bearer <CRON_SECRET>` (docs/commun/01 §7).
// Without a configured secret, or with one shorter than 32 characters (guessable), nothing is accepted.
export function isAuthorizedCron(request: Request, secret: string | undefined = process.env.CRON_SECRET): boolean {
  if (cronSecretProblem(secret) !== null || !secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  return timingSafeEqual(digest(token), digest(secret));
}
