import { NextResponse, type NextRequest } from "next/server";
import { buildContentSecurityPolicy, createNonce } from "@/shared/http/content-security-policy";
import { redirectTargetOf } from "@/modules/seo/adapters/in/next/redirect-gate";
import { mustServeMaintenance } from "@/modules/settings/adapters/in/next/maintenance-gate";

const PUBLIC_ADMIN_PATHS = ["/admin/connexion", "/admin/mot-de-passe-oublie", "/admin/reinitialiser", "/admin/activer"];
const SESSION_COOKIES = ["ltdd_admin_session", "__Host-ltdd_admin_session"];
const PATHNAME_HEADER = "x-ltdd-pathname";
const MAINTENANCE_PATH = "/maintenance";
const MAINTENANCE_RETRY_AFTER_SECONDS = "3600";
const MOVED_PERMANENTLY = 301;

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function sessionToken(request: NextRequest): string | undefined {
  for (const name of SESSION_COOKIES) {
    const value = request.cookies.get(name)?.value;
    if (value) return value;
  }
  return undefined;
}

// Cheap early redirect when there is no session cookie at all. The real check (session in the
// database, permissions) happens in every admin layout, page and action.
function guardAdmin(request: NextRequest, requestHeaders: Headers) {
  const { pathname, search } = request.nextUrl;
  requestHeaders.set(PATHNAME_HEADER, `${pathname}${search}`);

  const isPublic = PUBLIC_ADMIN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (!isPublic && !sessionToken(request)) {
    const login = new URL("/admin/connexion", request.url);
    login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

// Storefront: the maintenance page replaces every page for visitors (BO-10.2), then old addresses are redirected. The admin is never blocked.
async function guardStorefront(request: NextRequest, requestHeaders: Headers) {
  // Reached directly (the rewrite below targets it): served as it is, never rewritten onto itself.
  if (request.nextUrl.pathname === MAINTENANCE_PATH) return NextResponse.next({ request: { headers: requestHeaders } });

  if (await mustServeMaintenance(sessionToken(request))) {
    return NextResponse.rewrite(new URL(MAINTENANCE_PATH, request.url), {
      request: { headers: requestHeaders },
      status: 503,
      headers: { "Retry-After": MAINTENANCE_RETRY_AFTER_SECONDS, "Cache-Control": "no-store" },
    });
  }

  // Permanent redirect of an address whose slug changed (BO-07.7); the query string (UTM) is kept.
  const target = await redirectTargetOf(request.nextUrl.pathname);
  if (target) {
    const destination = request.nextUrl.clone();
    destination.pathname = target;
    return NextResponse.redirect(destination, MOVED_PERMANENTLY);
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

// The Content-Security-Policy carries a nonce renewed at each request (docs/commun/05 §5). Next.js reads it from
// the request header to put the nonce on its own scripts; the browser receives it in the response header.
export async function middleware(request: NextRequest) {
  const policy = buildContentSecurityPolicy({
    nonce: createNonce(),
    development: process.env.NODE_ENV === "development",
    upgradeInsecureRequests: (process.env.APP_URL ?? "").startsWith("https://"),
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("content-security-policy", policy);

  const response = isAdminPath(request.nextUrl.pathname) ? guardAdmin(request, requestHeaders) : await guardStorefront(request, requestHeaders);
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // The middleware reads the settings and the session in the database: Node.js runtime, not Edge.
  runtime: "nodejs",
  matcher: ["/admin", "/admin/:path*", "/((?!admin|api|_next|.*\\..*).*)"],
};
