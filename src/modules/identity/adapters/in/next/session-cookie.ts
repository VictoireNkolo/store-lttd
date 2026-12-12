import { cookies } from "next/headers";

const isProduction = process.env.NODE_ENV === "production";

// __Host- prefix in production: Secure, path=/, no Domain attribute.
export const ADMIN_SESSION_COOKIE = isProduction ? "__Host-ltdd_admin_session" : "ltdd_admin_session";

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
}

export async function writeSessionToken(token: string): Promise<void> {
  (await cookies()).set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

export async function clearSessionToken(): Promise<void> {
  (await cookies()).delete(ADMIN_SESSION_COOKIE);
}
