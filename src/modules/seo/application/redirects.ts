import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { RedirectRepository, StoredRedirect } from "../ports/redirect-repository";
import type { RedirectResolver } from "../ports/redirect-resolver";
import type { SlugRedirects } from "../ports/slug-redirects";
import { publicPathOf, type PublicLocation } from "./public-location";
import { InvalidRedirectPath, RedirectAlreadyExists, RedirectLoop, RedirectNotFound, RedirectToItself } from "./seo-errors";

export const SEO_AUDIT_MODULE = "seo";

const RESERVED_PREFIXES = ["/admin", "/api", "/_next"];
const MAX_PATH_LENGTH = 300;
const MAX_HOPS = 10;
// Plain URL path characters only (slugs and percent-encoding): no space, backslash, control or exotic character.
const PATH_CHARACTERS = /^[A-Za-z0-9\-._~%/]+$/;
const DOT_SEGMENT = /(^|\/)\.{1,2}(\/|$)/;

// A public path without query, fragment or trailing slash; null when it is not an address of the storefront.
export function normalizePath(raw: string): string | null {
  const [withoutFragment = ""] = raw.trim().split("#");
  const [path = ""] = withoutFragment.split("?");
  if (!path.startsWith("/") || path.startsWith("//") || path.length > MAX_PATH_LENGTH) return null;
  if (!PATH_CHARACTERS.test(path) || DOT_SEGMENT.test(path)) return null;
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path;
  if (RESERVED_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))) return null;
  return normalized;
}

// Keeps the table of redirects free of chains and loops: a redirect always points to a final address.
export class RedirectBook implements SlugRedirects {
  constructor(private readonly redirects: RedirectRepository) {}

  async slugChanged(previous: PublicLocation | null, current: PublicLocation): Promise<void> {
    const to = publicPathOf(current);
    // The new address is live: a redirect leaving it would hide the content.
    await this.redirects.deleteByFromPath(to);
    if (!previous) return;
    const from = publicPathOf(previous);
    if (from === to) return;
    await this.link(from, to, "automatic", null);
  }

  // Creates or moves the redirect `from → to`; refuses it if it closes a loop.
  async link(from: string, to: string, origin: "automatic" | "manual", createdBy: string | null): Promise<string> {
    const target = await this.finalTarget(to);
    if (target === from) throw new RedirectLoop();
    await this.redirects.retarget(from, target);
    await this.redirects.upsert({ fromPath: from, toPath: target, origin, createdBy });
    return target;
  }

  private async finalTarget(path: string): Promise<string> {
    let current = path;
    for (let hop = 0; hop < MAX_HOPS; hop += 1) {
      const next = await this.redirects.findByFromPath(current);
      if (!next) return current;
      current = next.toPath;
    }
    throw new RedirectLoop();
  }
}

type AdminDependencies = { redirects: RedirectRepository; book: RedirectBook; auditLog: AuditLog };
type Actor = { userId: string };

export class RedirectAdmin {
  constructor(private readonly deps: AdminDependencies) {}

  list(): Promise<StoredRedirect[]> {
    return this.deps.redirects.list();
  }

  async create(actor: Actor, input: { fromPath: string; toPath: string }): Promise<void> {
    const from = normalizePath(input.fromPath);
    if (!from) throw new InvalidRedirectPath("fromPath");
    const to = normalizePath(input.toPath);
    if (!to) throw new InvalidRedirectPath("toPath");
    if (from === to) throw new RedirectToItself();
    if (await this.deps.redirects.findByFromPath(from)) throw new RedirectAlreadyExists(from);

    const target = await this.deps.book.link(from, to, "manual", actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "redirect.created",
      module: SEO_AUDIT_MODULE,
      entityType: "Redirect",
      after: { fromPath: from, toPath: target },
    });
  }

  async delete(actor: Actor, id: string): Promise<void> {
    const redirect = await this.deps.redirects.findById(id);
    if (!redirect) throw new RedirectNotFound();
    await this.deps.redirects.deleteById(id);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "redirect.deleted",
      module: SEO_AUDIT_MODULE,
      entityType: "Redirect",
      entityId: id,
      before: { fromPath: redirect.fromPath, toPath: redirect.toPath },
    });
  }
}

export class StoredRedirectResolver implements RedirectResolver {
  constructor(private readonly redirects: RedirectRepository) {}

  async resolve(path: string): Promise<string | null> {
    const normalized = normalizePath(path);
    if (!normalized) return null;
    return (await this.redirects.findByFromPath(normalized))?.toPath ?? null;
  }
}
