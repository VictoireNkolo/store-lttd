import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, createNonce } from "./content-security-policy";

const directive = (policy: string, name: string) => policy.split("; ").find((part) => part.startsWith(`${name} `) || part === name);

describe("buildContentSecurityPolicy", () => {
  const policy = buildContentSecurityPolicy({ nonce: "abc123" });

  it("allows scripts by nonce only, with no inline or eval escape in production", () => {
    expect(directive(policy, "script-src")).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toContain("unsafe-eval");
    expect(directive(policy, "script-src")).not.toContain("unsafe-inline");
  });

  it("forbids framing, plugins and foreign bases and forms", () => {
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("form-action 'self'");
  });

  it("keeps the images, fonts and requests on the site, and the video frame on its embed host only", () => {
    expect(directive(policy, "img-src")).toBe("img-src 'self' data: blob:");
    expect(directive(policy, "font-src")).toBe("font-src 'self'");
    expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
    expect(directive(policy, "frame-src")).toBe("frame-src https://www.youtube-nocookie.com");
  });

  it("opens eval and WebSockets in development only, and upgrades requests only over HTTPS", () => {
    const development = buildContentSecurityPolicy({ nonce: "n", development: true });
    expect(directive(development, "script-src")).toContain("'unsafe-eval'");
    expect(directive(development, "connect-src")).toContain("ws:");
    expect(policy).not.toContain("upgrade-insecure-requests");
    expect(buildContentSecurityPolicy({ nonce: "n", upgradeInsecureRequests: true })).toContain("upgrade-insecure-requests");
  });
});

describe("createNonce", () => {
  it("is different at each call and safe inside a header", () => {
    const first = createNonce();
    expect(first).not.toBe(createNonce());
    expect(first).toMatch(/^[A-Za-z0-9+/=]+$/);
  });
});
