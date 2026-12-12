import { headers } from "next/headers";

export type RequestContext = { ip: string | null; userAgent: string | null };

// x-forwarded-for is only trustworthy behind our own reverse proxy (production hosting).
export async function readRequestContext(): Promise<RequestContext> {
  const all = await headers();
  const forwarded = all.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ip: forwarded || all.get("x-real-ip") || null,
    userAgent: all.get("user-agent")?.slice(0, 512) ?? null,
  };
}

export const PATHNAME_HEADER = "x-ltdd-pathname";

export async function readRequestedPath(): Promise<string | null> {
  return (await headers()).get(PATHNAME_HEADER);
}
