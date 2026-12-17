import type { NextConfig } from "next";

// Headers of every response (docs/commun/05 §5). The Content-Security-Policy is not here: it carries a nonce, so the
// middleware sets it at each request (src/middleware.ts, src/shared/http/content-security-policy.ts).
// Strict-Transport-Security only in production: a browser keeps it for two years for the host that sent it, which
// must never be localhost. No `preload` until the domain is chosen (decision D10): that list is hard to leave.
const isProduction = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const adminHeaders = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "pino", "pino-pretty", "nodemailer"],
  // Files read at run time by the generated share card: traced into the deployment (standalone or not).
  outputFileTracingIncludes: { "/partage/produit/[slug]": ["./src/modules/seo/adapters/in/next/share-card-assets/**/*"], "/partage/[kind]/[...key]": ["./src/modules/seo/adapters/in/next/share-card-assets/**/*"] },
  experimental: {
    authInterrupts: true,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin/:path*", headers: adminHeaders },
      { source: "/admin", headers: adminHeaders },
      { source: "/apercu/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/panier", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};

export default nextConfig;
